---
title: "Building a governed AI gateway on Amazon Bedrock: what the docs didn't tell me"
description: "Lessons from putting GitHub Copilot and other coding tools on Anthropic and OpenAI models through one governed gateway on Amazon Bedrock."
date: 2026-12-02
tags: [amazon-bedrock, github-copilot, ai-gateway, aws-lambda, guardrails]
related: claude-bedrock-proxy
draft: true
---

Developers wanted frontier models in the tools they already use: GitHub Copilot, Claude Code, Xcode and Android Studio. I work with a regulated financial services company, where that is only acceptable if the security controls hold whether or not the calling tool cooperates. So instead of configuring each tool, I built a gateway: an OpenAI-compatible API in front of Amazon Bedrock that is the only thing in its AWS account allowed to call a model. Every request passes the same authentication, model allow-list, guardrail and budget check, whichever tool sent it.

The [case study](/projects/claude-bedrock-proxy/) covers what it does. This post is about what surprised me while building it. Most of it isn't in any documentation I could find.

## The shape of it

GitHub Copilot can use your own model endpoint ("bring your own key"), but it speaks the OpenAI chat-completions API and sends a bearer token. Bedrock speaks its own Converse API and wants requests signed with AWS SigV4. The gateway sits between them:

1. **API Gateway** receives the OpenAI-shaped request.
2. **A Lambda function** checks the token, maps the requested model name to an approved model, translates the request to Converse, attaches the guardrail and checks the caller's weekly budget.
3. **Bedrock** runs the model through private VPC endpoints; the function signs the call with its own short-lived role credentials.
4. The response is translated back, buffered or streamed, and usage is settled against the caller's budget.

GitHub only ever holds an opaque token. Nothing outside the account can sign a Bedrock request, and a leaked token is revoked by rotating one secret.

## Lesson 1: you can't make a guardrail mandatory with IAM

My first plan was to let IAM do the enforcing: deny any `bedrock:InvokeModel` call that doesn't carry our guardrail, using the `bedrock:GuardrailIdentifier` condition key. The IAM policy simulator agreed it would work.

It didn't. With the Converse API the guardrail travels in the request body, and a policy with that condition denied every Converse call, compliant or not. The simulator said allow; the real call said deny, every time.

The design that works is simpler: the gateway is the only principal allowed to invoke models, and it injects the guardrail from its own configuration on every call. The caller can't choose a guardrail, turn it off or point at a draft version. If you're planning the same thing, test the real API call early and treat the simulator as a hint, not a proof.

I also chose not to use Bedrock's own OpenAI-compatible endpoint, which would have saved the translation work. It sits outside the guardrail path we needed, so the security assessment ruled it out.

## Lesson 2: translating OpenAI to Converse is mostly edge cases

The happy path is a day's work. The rest took weeks, and nearly every fix came from a real Copilot request that Bedrock rejected. A few that are worth knowing:

- **Turns must alternate and start with the user.** OpenAI clients happily send two user messages in a row, or a history that starts with the assistant. Merge consecutive same-role messages, and insert a short user turn at the start if needed.
- **Tool results are user turns.** OpenAI's `role: tool` messages become `toolResult` blocks inside a user turn. An empty tool result fails the whole request, so it needs a placeholder.
- **Tool names have a stricter format.** Bedrock allows `[a-zA-Z0-9_-]{1,64}`. Tools from MCP servers often break that, so names are rewritten to a safe alias and mapped back in the response. The alias includes a hash of the original, so two names that clean up the same way can't collide silently:

```python
import hashlib, re

OK = re.compile(r"[A-Za-z0-9_-]{1,64}")
BAD = re.compile(r"[^A-Za-z0-9_-]")

def safe_name(name: str, aliases: dict) -> str:
    if OK.fullmatch(name):
        alias = name
    else:
        digest = hashlib.sha1(name.encode()).hexdigest()[:8]
        alias = f"{BAD.sub('_', name)[:54]}_{digest}"
    if aliases.get(alias, name) != name:
        raise ValueError(f"{name!r} collides with {aliases[alias]!r}")
    aliases[alias] = name
    return alias
```

- **Tool history without tools.** If a request carries earlier tool calls but offers no tools this time, Converse rejects it. The history has to be rendered as plain text instead.
- **Streaming tool calls use two different indexes.** OpenAI's `tool_calls[].index` counts tool calls only; Bedrock's `contentBlockIndex` counts text blocks too. Mix them up and two tool calls merge into one broken one. Keep a small map from block index to tool-call ordinal.
- **Token usage is counted differently.** Bedrock's input tokens exclude cache reads and writes; OpenAI's `prompt_tokens` includes them. Add them up, or every dashboard downstream undercounts.

The testing lesson came with it: my early tests checked what the code did with its input, and the first real requests still failed validation four different ways. The tests that helped were the ones that asserted the *output* would be accepted by Bedrock's schema.

## Lesson 3: the client shapes the protocol more than the spec does

Copilot has opinions about responses, and they matter more than what the OpenAI spec allows.

- A response with `finish_reason: "content_filter"` is discarded, and the user is told the answer "matched public code". That is misleading when the real reason is our guardrail. So a guardrail block is returned as an ordinary answer that explains the policy, and it's still recorded as an intervention in our metrics.
- A response with `finish_reason: "length"` is thrown away too, so truncating long answers doesn't give people a shorter answer. It gives them nothing.

Several of the gateway's design decisions exist only because of behaviour like this. Read the spec, then watch what the client actually does with your responses.

## Lesson 4: a token ceiling is a cliff, not a slope

API Gateway's REST integration times out at 29 seconds by default. At the generation rates I measured, 65 to 87 tokens a second for the models we started with, that leaves room for roughly 1,200 to 1,500 output tokens. Long agentic answers hit the wall, and Copilot discarded the truncated result.

Response streaming fixed the timeout. API Gateway REST integrations can now stream (`responseTransferMode: STREAM`), and with Lambda Web Adapter in front of a small ASGI app the 29-second limit no longer applies. Two details caught me out: the streaming integration needed its own REST API rather than a separate stage, and every route on the function had to stream, because the adapter's mode is set per function.

The surprise came when I set per-model output ceilings. I had measured them with a small prompt, and a 10,000-token ceiling looked generous. Then I tried a realistic one: about 15,000 tokens of code to rewrite, at medium reasoning effort. The two newest Claude models returned **no answer at all** at 10k, 16k, 24k and 32k output tokens. They spent the entire budget reasoning, for up to five minutes, and stopped before writing a word. At 64k they produced the full answer.

A lower ceiling didn't produce a shorter answer. It produced none. The OpenAI models in the same test finished inside 32k, so the ceilings are now per model and per reasoning-effort level, measured with the prompt shapes that fail in production rather than easy ones. I also found that a missing `max_tokens` had been falling back to a hard-coded 4,096, which almost all real traffic hit. It now defaults to the model's own measured ceiling.

## Lesson 5: deadlines need more care than timeouts

A Lambda function that runs out of time doesn't fail politely; the platform kills it and the client sees an empty 502. I wanted a clean error with a request ID instead.

- **Signals don't work.** `SIGALRM` is never delivered in the Lambda Python runtime, so a signal-based deadline still ended in an empty 502.
- **Read timeouts don't cover it.** A socket read timeout applies per read, not to the whole call.
- **What works on the buffered path** is running the model call on a worker thread and joining it against the invocation's remaining time, minus a small margin. If the model runs out of time, the function returns a 504 itself.
- **On the streaming path**, the translator checks the remaining time between events and, near the end, sends a final error event and `[DONE]`, so the client never sees a stream that simply stops. The margin has to be larger than the longest gap between chunks, which I measured rather than guessed.

One retry is allowed, only before the first byte reaches the client and only for transient service errors. Those had no billed tokens, so retrying doesn't distort anyone's budget.

## Lesson 6: prompt caching only pays if your translation is byte-stable

An agentic client re-sends the whole conversation on every turn: a large system prompt, dozens of tool definitions and every earlier message and tool result. Each new request differs from the last only at the end. In one session I looked at, a 458-token message sat on top of a 71,000-token prefix that had already been sent.

That makes prompt caching extremely effective. In the gateway's first month, 96% of prompt tokens were served from cache. But it only works if every earlier part of the request is byte-for-byte identical to last time. Anything that varies per request (a timestamp, a different tag on an older turn, a non-deterministic tool alias) silently breaks the cache, and you pay full price for the whole prefix without any error.

That constraint now shapes other decisions. For example, it is why tool aliases are deterministic hashes, and why any change to how earlier turns are processed is checked against the cache hit rate before it ships.

## Lesson 7: enabling private DNS on one endpoint changes the whole VPC

The function reaches Bedrock and Secrets Manager through interface VPC endpoints, with no route to the internet. Turning on private DNS for an interface endpoint feels like a local setting. It isn't: it attaches a private hosted zone to the whole VPC, so every workload in that VPC now resolves the service's public name to your endpoint.

In a VPC shared with unrelated build agents, that broke them, and `terraform plan` gave no hint. The fix was to leave private DNS off for that endpoint and have the function address it by the endpoint's own DNS name.

## Lesson 8: small things that bit

- **Constant-time comparison wants bytes.** `hmac.compare_digest` on two `str` values raises `TypeError` if either contains non-ASCII characters, turning a 401 into a 502 with a stack trace. Encode first.
- **Upstream errors can quote the caller's content.** Bedrock validation messages sometimes include parts of the request, so the gateway passes through only messages that match a short allow-list and replaces the rest with a generic message and a request ID.
- **Corporate TLS inspection buffers responses.** Client-side timings for streaming were meaningless behind it, so every latency measurement moved inside the function.

## What it adds up to

The gateway has been live in production since November 2026. In its first month it served more than 100,000 requests from over 30 developers, the guardrail blocked more than 440 unsafe requests, and long agentic requests had zero stream deadline overruns.

The broader lesson is about where controls live. Asking every tool to apply your guardrail, model list and logging means trusting every tool, and every future version of it. Putting one governed endpoint in front of the models means the controls hold whatever the caller does. The cost is owning a translation layer, and most of the work is in its edge cases.

If you're building something similar and want to compare notes, [email me](mailto:naman.kumar2397@gmail.com).
