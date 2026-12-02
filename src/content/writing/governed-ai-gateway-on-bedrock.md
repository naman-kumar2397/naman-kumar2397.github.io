---
title: "Building a governed AI gateway on Amazon Bedrock: what the docs didn't tell me"
description: "Eight lessons from building a governed AI gateway on Amazon Bedrock for GitHub Copilot and other tools: what broke, why, and how it was fixed."
date: 2026-12-02
tags: [amazon-bedrock, github-copilot, ai-gateway, aws-lambda, guardrails]
related: claude-bedrock-proxy
draft: false
---

Developers wanted frontier models in the tools they already use: GitHub Copilot, Claude Code, Xcode and Android Studio. I work with a regulated financial services company, where that is only acceptable if the security controls hold whether or not the calling tool cooperates. So instead of configuring each tool, I built a gateway: an OpenAI-compatible API in front of Amazon Bedrock that is the only thing in its AWS account allowed to call a model. Every request passes the same authentication, model allow-list, guardrail and budget check, whichever tool sent it.

The [case study](/projects/claude-bedrock-proxy/) covers what it does. This post is about what surprised me while building it, between September and November 2026: what I saw first, what I tried that didn't work, the root cause, the fix, and what now stops it coming back. Most of it isn't in any documentation I could find.

## The shape of it

GitHub Copilot can use your own model endpoint ("bring your own key"), but it speaks the OpenAI chat-completions API and sends a bearer token. Bedrock speaks its own Converse API and wants requests signed with AWS SigV4. The gateway sits between them:

1. **API Gateway** receives the OpenAI-shaped request.
2. **A Lambda function** checks the token, maps the requested model name to an approved model, translates the request to Converse, attaches the guardrail and checks the caller's weekly budget.
3. **Bedrock** runs the model through private VPC endpoints; the function signs the call with its own short-lived role credentials.
4. The response is translated back, buffered or streamed, and usage is settled against the caller's budget.

GitHub only ever holds an opaque token. Nothing outside the account can sign a Bedrock request, and a leaked token is revoked by rotating one secret.

## Lesson 1: IAM couldn't make the guardrail mandatory for us

**What I saw first.** I wanted IAM as a backstop: allow model invocation only when the request names our guardrail, using the `bedrock:GuardrailIdentifier` condition key, so nothing could reach a model without it. In the sandbox, every real Converse call was refused with "no identity-based policy allows". The IAM policy simulator said the same policy allowed the call.

```json
{
  "Effect": "Allow",
  "Action": "bedrock:InvokeModel",
  "Resource": "arn:aws:bedrock:*:*:inference-profile/*",
  "Condition": {
    "StringEquals": { "bedrock:GuardrailIdentifier": "<guardrail-arn>:<version>" }
  }
}
```

**What didn't work.** The guardrail ID as the condition value, then the full ARN. Both failed the same way. The simulator didn't help, because it evaluates whatever context you hand it, not what the service actually sends.

**Root cause.** Converse carries the guardrail inside the JSON request body, not in a request header. For the models we tested at the time, the service didn't populate the condition key from the body, so the condition never matched and the Allow never applied. InvokeModel sends the guardrail as a header, so the condition can work there. A later re-test with another provider's model did populate the key, so this looks model- or provider-dependent, or it has changed. Test it yourself before relying on either answer.

**The fix.** A simpler design that doesn't depend on the condition:

- The gateway injects the guardrail from its own configuration on every call and never reads it from the request, so a caller can't choose a different guardrail, turn it off or point at a draft.
- The gateway's execution role is the only principal allowed to invoke models.
- Terraform refuses a draft guardrail version and publishes a new version whenever the guardrail changes.

I also chose not to switch to InvokeModel just to get the condition back. It would have cost the provider-neutral request shape that later made adding OpenAI models straightforward.

**How it stays fixed.** The IAM policy has a comment where the condition used to be, explaining why it's absent, so nobody adds it back. Tests assert the guardrail configuration is present on both the buffered and the streaming call paths.

**If you're building this:** prove an IAM condition with a real API call. The policy simulator is a hint, not a proof.

## Lesson 2: translating OpenAI to Converse is mostly edge cases

**What I saw first.** The very first request from a real Copilot client came back with the gateway's own 400: "the request was rejected by Bedrock as malformed". In other words, Bedrock had rejected my translation of a perfectly normal Copilot request.

**What didn't work.** Reading the code and the tests. Every test checked what the code did with its input. None checked that the output was something Bedrock would accept, and that is exactly where all the defects were. Four schema violations were fixed that morning, code review found three more within the hour, and a live request found another that afternoon.

**Root cause.** OpenAI's chat format is permissive and Converse is strict, and a coding agent uses every permissive corner:

| What Copilot sent | What Converse wants | The fix |
| --- | --- | --- |
| An empty tool result | No empty text blocks | A short placeholder |
| The same tool twice (two MCP servers) | Unique tool names | De-duplicate, first wins |
| Tool names with dots and spaces | `[a-zA-Z0-9_-]{1,64}` | A safe alias, reversed in the response |
| A tool with no parameters | An object schema | `{"type": "object", "properties": {}}` |
| Images in assistant turns | Images on user turns only | Drop the image, keep the text |
| Earlier tool calls, but no tools offered | Tool blocks need a tool config | Render the history as plain text |

The last one failed roughly a third of requests in one live session, because some of Copilot's auxiliary calls resend the whole history without the tool list. Stubbing a tool config instead would invite the model to call tools the client never offered.

The tool-name alias includes a hash of the original, so two names that clean up the same way can't collide silently, and names that already conform pass through byte-for-byte:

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

Two more differences are worth designing for from the start, even though they never bit me:

- **Turns must alternate and start with the user.** OpenAI clients happily send two user messages in a row, or a history that starts with the assistant. Merge consecutive same-role messages, and add a short opening user turn if needed.
- **Streaming tool calls use two different indexes.** OpenAI's `tool_calls[].index` counts tool calls only; Bedrock's `contentBlockIndex` counts text blocks too. Keep a map from one to the other, or two tool calls merge into one broken one.

And one that did bite, a week after I added prompt caching: **token usage is counted differently.** Bedrock's input tokens exclude cache reads and writes; OpenAI's `prompt_tokens` includes them. Until I added them up, one large, fully cached turn reported `prompt_tokens: 2`.

A quieter one: the long-context beta header was added by an SDK hook registered for the Converse operation, and botocore scopes hooks by operation name, so it never fired for ConverseStream. Long context looked enabled for streaming requests and wasn't. The fix registers the hook for every operation in a list, and the test drives the module's own start-up registration rather than registering the hook itself.

**How it stays fixed.** A test class now asserts that translated requests satisfy Bedrock's schema: the output direction the original tests were missing. Every 400 also carries a request ID. The next defect, a zero-argument tool at position 39 of 40, was found with a single log query in under a minute; the earlier ones each needed a reproduction.

**If you're building this:** test that what you send would be accepted downstream, not just what you do with what you receive, and put a request ID in every error. When you hook an SDK, test through the exact operation production calls.

## Lesson 3: the client decides what your response means

**What I saw first.** Two separate surprises when I pointed a real Copilot client at the gateway:

- **A guardrail block.** The gateway returned `finish_reason: "content_filter"`, which is the correct OpenAI value. Copilot threw away the body and showed "Sorry, the response matched public code so it was blocked." Nothing had matched public code, and the message sent a developer looking for a licensing problem that didn't exist.
- **A truncated answer.** With `finish_reason: "length"`, Copilot showed nothing at all.

**What didn't work.** For blocks, the spec-correct value. For truncation, lowering the output ceiling so answers fitted inside the deadline, which just produced more `length` responses, also discarded. Reporting `stop` on a truncated answer was never an option: in agent mode, the agent would treat a half-written edit as finished.

**Root cause.** Copilot interprets OpenAI finish reasons by its own product rules, not just the spec. A spec-correct response can still be a useless one.

**The fix.**

- A guardrail block is returned as an ordinary `stop` whose content is the policy message, so the developer sees why. It falls back to `content_filter` only when there's no message to carry.
- Server-side metrics still record Bedrock's real stop reason, so monitoring loses nothing.
- Truncation was solved properly with streaming and larger output ceilings (lessons 4 and 5).
- A related case: a successful response with no content, because the model spent everything on reasoning, is now an explicit error that says what happened, rather than a silent empty answer.

**How it stays fixed.** Tests pin the block-to-`stop` mapping, the fallback, and that the metric keeps the original reason. A metric counts reasoning-only responses.

**If you're building this:** test every finish reason and error shape against the real client before deciding what "correct" means.

## Lesson 4: a token ceiling is a cliff, not a slope

**What I saw first.** Three waves of the same underlying problem:

1. **Late September.** The first real request timed out. Bedrock's invocation log showed a small input and 8,192 output tokens, far more than fits in the roughly 26 seconds a buffered response had.
2. **Days later.** One large Claude model, capped at 4,096 output tokens, returned nothing: about 59 seconds, then no text.
3. **Mid-October.** A developer reported an "empty response with no text or tool calls" error. The logs showed long agent sessions, dozens of turns and dozens of tools, stopping at the token limit with nothing to show.

**What didn't work.**

- A ceiling measured with a trivial prompt. It ignored the time spent reading a large input, so real requests still timed out.
- The diagnosis "this model doesn't stream". It actually had extended thinking on by default, and the reasoning block arrives in one piece. I'd misread time spent reasoning as a slow generation rate.
- Turning thinking off with one payload for the whole model family. A newer model rejected it and wanted a different spelling, and another model has no "off" at all.
- Ceilings measured on a small, roughly 2,000-token prompt, where 10,000 output tokens was plenty.

**Root cause.** Two things combined:

- Reasoning models spend output budget on thinking before they write the answer. On a hard, realistic prompt the reasoning alone can exceed the ceiling, and then you get no answer, not a shorter one.
- An absent `max_tokens` fell back to a hard-coded 4,096 on the server. Almost no client sends `max_tokens`, so that one constant decided the budget for almost all traffic, and the carefully measured ceilings were rarely used.

**The fix.** I re-measured on a realistic prompt: about 15,000 tokens of code to rewrite, at medium reasoning effort.

| Output ceiling | Newest Claude models |
| --- | --- |
| 10k, 16k, 24k, 32k | No answer at all, after 80 to 300 seconds of reasoning |
| 64k | The full answer: tens of thousands of characters |

The OpenAI models finished inside 32k on the same prompt, with no cliff. So now:

- An absent `max_tokens` defaults to the model's own ceiling, chosen per model and per reasoning-effort level. It's one line in shared code, so both the buffered and streaming paths get it.
- Ceilings are 64k for the newest Claude models and 32k for the OpenAI models, measured on that prompt.
- Timeouts were raised so those ceilings can actually be generated (lesson 5).
- When no effort level applies, thinking is turned off using a per-model table of the spelling each model accepts.
- A reasoning-only response is an explicit error and a metric.

**How it stays fixed.** There are now tests for the absent-`max_tokens` branch. Every earlier ceiling test sent a value, so the branch that decided almost all production traffic had no test at all. Latency alarms were re-derived after the change; a review caught that the old thresholds would have been permanently in breach.

**If you're building this:** measure output ceilings on the hardest prompt shape your users really send, and check what every absent parameter defaults to.

## Lesson 5: a deadline is something you enforce, not something you configure

**What I saw first.**

- **Buffered path.** Long answers ended in an empty 502. Lambda killed the function at its timeout, before any response could be written.
- **Streaming path.** An overrunning answer ended in "Empty reply from server": no frames, no error, no `[DONE]`.
- **The first real streaming session.** Every request to the slowest model died after about 30 seconds without a single frame.
- **A month later.** Developers reported more model errors. The logs showed transient Bedrock server errors arriving before the first event.

**What didn't work.**

- **A read timeout on its own.** It applies to each socket read, not the whole call, and doesn't account for a cold start. Two identical requests diverged: one got a clean 504, the other was killed mid-read.
- **A `SIGALRM` deadline.** The Lambda Python runtime never delivered the signal, which I confirmed from the absence of the log line the handler would have written.
- **A 30-second streaming read timeout,** on the mistaken belief that it detects stalls between chunks. The first read is the wait for the first chunk, and with the guardrail checking each chunk before release, that wait grows with the length of the answer.

**Root cause.** Nothing in the transport enforces a deadline across the whole call. Lambda kills the function without warning, and a killed function returns no body. On the streaming path the HTTP 200 has already gone out, so the only way to report failure is a frame inside the stream, and that needs time left to write it.

**The fix.**

- **Buffered:** run the model call on a worker thread and join it against the invocation's remaining time minus a small margin, then return a clean 504 with the request ID. An abandoned call can't be cancelled, so abandoned calls still running are counted and logged.

```python
import threading

def call_with_deadline(fn, context, margin_s=2.0):
    result = {}
    worker = threading.Thread(target=lambda: result.update(value=fn()), daemon=True)
    worker.start()
    worker.join(timeout=context.get_remaining_time_in_millis() / 1000 - margin_s)
    if worker.is_alive():
        return None  # caller returns a 504 with the request ID
    return result.get("value")
```

- **Streaming:** check the remaining time after each event, so the event just read isn't lost. With under 10 seconds left, close the stream with an error frame and `[DONE]`. The 10 seconds came from measuring the worst gaps between chunks, about 5.5 to 6.5 seconds.
- **Timeouts:** the read timeout sits just below the function timeout, so the handler's own deadline stays in charge.
- **Retry:** exactly one, only before the first event, only for two transient server errors, and only in the first 60 seconds. Every failure of that kind I saw arrived within about 48 seconds and carried no billed tokens. Throttling, timeouts and validation errors are not retried.

A related failure: three early streams returned a 200 whose body simply stopped, indistinguishable from a complete short answer. The SDK's event stream raises an exception when a read fails, rather than yielding an error event, so my error-event branch never ran. The fix guards the iterator's advance, deliberately not the loop body, which would also swallow translation bugs, and turns a failure into an error frame and `[DONE]`.

**How it stays fixed.** A test uses real timing rather than a mocked exception, because the join timeout is the thing at risk. Other tests feed iterators that raise mid-stream. A metric counts streams that hit the deadline, and a timing line is written from a `finally` block so even a stream that dies reports in. The guard was proved live by temporarily lowering the function timeout.

**If you're building this:** derive deadlines from the time the invocation actually has left, leave enough margin to write the error, and never rely on signals in Lambda. On a streaming API, test failures that arrive as exceptions as well as those that arrive as events.

## Lesson 6: prompt caching only pays if the translation is byte-stable

**What I saw first.** No alert, just usage numbers: on every large request, `cached_tokens` was 0. Each agent turn was re-reading, and re-billing, the whole conversation.

**What didn't work.** Caching only the system prompt and tool list. That's where much of the repeated input sits, but it does nothing for the growing conversation. Then a rolling checkpoint on every request, including single-message ones, which wrote large cache entries that were rarely read again: about a 3% hit rate in one session.

**Root cause.** Prompt caching matches a byte-exact prefix up to a cache checkpoint. An agentic client resends the whole conversation every turn, so the prefix is huge and almost unchanged, but only if the gateway translates the same earlier turns into exactly the same bytes every time. In one session I looked at, a 458-token message sat on top of a 71,000-token prefix that had already been sent. Anything that varies per request silently breaks the match: a non-deterministic alias, tagging some turns and not others, reordered fields.

**The fix.**

- Two checkpoints: one after the system prompt and tools, and one at the end of the latest turn, so the next request reads this one as cached prefix.
- No rolling checkpoint on single-message requests, and never more checkpoints than a request allows.
- Byte stability as a rule: conforming tool names pass through untouched, aliases are deterministic hashes, and guardrail tagging is applied identically to every eligible turn on every request, not just the newest.
- Checkpoints only go to models that accept them; the OpenAI models cache automatically.

In the gateway's first month, 96% of prompt tokens were served from cache.

**How it stays fixed.** The first caching tests called the helper directly, so deleting either call site left every test green. The new ones were mutation-checked: removing each call site fails exactly one test. Dashboards show cache reads and writes separately.

**If you're building this:** treat "same input, same bytes" as an invariant with tests. A broken cache doesn't raise an error; it just costs more.

## Lesson 7: private DNS on one endpoint changed DNS for everyone in the VPC

**What I saw first.** An outage, though not of my service. Build agents sharing the VPC started failing every build with a connection timeout while fetching their own secrets. The pipeline that deploys the gateway runs on those agents, so the normal deployment path was down too.

**What didn't work.** Widening the endpoint's security group to the whole VPC would have restored connectivity. I rejected it: it would leave this stack permanently in the path of every Secrets Manager call in the VPC.

**Root cause.** `private_dns_enabled = true` doesn't add a name for you. It attaches a private hosted zone for that service's public hostname to the entire VPC. Every workload in the VPC then resolved Secrets Manager to my endpoint, whose security group admitted only my function, with no fallback. `terraform plan` shows none of this.

The same plan hid a second, quieter bug. A module-level `depends_on` deferred every data source to apply time, which made the endpoint's service name unknown at plan time and forced a replacement. So an unrelated guardrail change planned a destroy-and-recreate of the VPC endpoints. I had earlier dismissed the same symptom as a refresh artefact.

**The fix.** Private DNS stays off on that endpoint, and the function addresses the endpoint by its own DNS name. Traffic still goes over PrivateLink:

```hcl
resource "aws_vpc_endpoint" "secrets" {
  vpc_id              = var.vpc_id
  service_name        = "com.amazonaws.${var.region}.secretsmanager"
  vpc_endpoint_type   = "Interface"
  private_dns_enabled = false # VPC-wide side effect: see above
}
```

```python
secrets = boto3.client(
    "secretsmanager",
    region_name=REGION,
    endpoint_url=f"https://{SECRETS_ENDPOINT_DNS}",
)
```

The endpoint's DNS name is chosen as the single non-zonal entry, so if what AWS returns ever changes, the deployment fails rather than quietly picking a name that works from only one subnet. The stray `depends_on` was removed.

**How it stays fixed.** A comment on the endpoint says why the flag must stay off, and a comment on endpoints where private DNS is safely on warns against copying that to a shared service. A guardrail change no longer touches the endpoints in the plan.

**If you're building this:** in a shared VPC, treat `private_dns_enabled` as a change to other teams' workloads, because the plan will never show it.

## Lesson 8: small gotchas

**Constant-time comparison wants bytes.** This one was caught at design time, not in production. `hmac.compare_digest` raises `TypeError` when given a `str` containing non-ASCII characters, so a garbage token would have produced a 502 and a stack trace instead of a 401. Encode first:

```python
import hmac

def tokens_match(presented: str, expected: str) -> bool:
    return hmac.compare_digest(presented.encode("utf-8", "surrogatepass"),
                               expected.encode("utf-8", "surrogatepass"))
```

**Upstream errors can quote the caller's content.** Bedrock's validation messages name the offending field and can quote its value, so the gateway returns a generic "malformed" message and a request ID instead, passing through only messages on a short allow-list. In early October I found the one allowed message, "context too long", never matched: through Converse the live text carries a prefix that a direct test call doesn't, and the test fixture was a paraphrase, so the tests passed. The allow-list now accepts both forms and stays fully anchored, and the test strings are captured from real responses.

**Tests that agreed with the wrong answer.** Per-developer keys deployed to the sandbox loaded an empty key map, so every personal key was rejected, while every unit test passed. The batch secrets API returns its values under one member name; the code and its fixtures both used the shape name from the service model, so they agreed with each other and not with AWS. Separately, a review found three test files that skipped most of their tests when run directly and still printed OK: `unittest.main()` sat halfway down each file, before the later test classes existed. Both were fixed the day they were found, and a failed refresh now keeps the previous key map rather than caching an empty one.

**Corporate TLS inspection makes client-side streaming timings meaningless.** A long streamed answer arrived in Copilot as one block after about 47 seconds, even though Bedrock had delivered it in 11 pieces. A built-in, GitHub-hosted model on the same laptop and network behaved the same way, which ruled out the gateway: the corporate TLS-inspecting proxy buffers whole response bodies. All timing is now measured inside the function (time to first chunk, time to first byte written, largest gap between chunks), written from a `finally` block so failed streams still report.

**If you're building this:** build SDK response fixtures and error allow-lists from captured live responses, never from documentation, the service model or memory.

## What it adds up to

The gateway has been live in production since November 2026. In its first month it served more than 100,000 requests from over 30 developers, the guardrail blocked more than 440 unsafe requests, and long agentic requests had zero stream deadline overruns.

Looking back, almost every lesson has the same shape: something that looked correct by the spec, the docs or the tests was wrong in the real system. The policy simulator, the spec-correct finish reason, the paraphrased fixture, the ceiling measured on an easy prompt. The fixes that lasted came from testing against the real thing: real API calls, real clients, captured responses and the prompts people actually send.

The broader point is about where controls live. Asking every tool to apply your guardrail, model list and logging means trusting every tool, and every future version of it. Putting one governed endpoint in front of the models means the controls hold whatever the caller does. The cost is owning a translation layer, and most of the work is in its edge cases.

If you're building something similar and want to compare notes, [email me](mailto:naman.kumar2397@gmail.com).
