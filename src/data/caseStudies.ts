/**
 * Flagship engineering case studies.
 *
 * Every sentence here must be traceable to the resume. Sections the resume does
 * not cover are left empty with a TODO and are simply not rendered: do not fill
 * them with plausible-sounding detail. Keep client architecture high level.
 */

export interface FlowStep {
  label: string;
  detail?: string;
  /** Logo files in src/assets/logos (without .svg), shown by figures that support them. */
  logos?: string[];
}

export interface DiagramColumn {
  title: string;
  nodes: FlowStep[];
}

/** Animated figure: one dot per log event at the real rate, from old platforms into one sink. */
export interface LogStreamVisual {
  kind: 'log-stream';
  sink: string;
  /** perWeek must match the figures stated elsewhere in the study. */
  sources: { label: string; org: string; perWeek: number; display: string }[];
}

/**
 * Animated figure: requests from several client tools pass one gateway and its checks on the way
 * to the model providers. Illustrative only: dot rates are not real volumes.
 */
export interface GatewayVisual {
  kind: 'gateway';
  clients: FlowStep[];
  gateway: FlowStep;
  /** In order. `block` marks the check that turns some requests back (drawn in red). */
  checks: { label: string; block?: boolean }[];
  providers: FlowStep[];
  observe: FlowStep;
  /** Label for the boundary around the gateway and the providers. */
  boundary: string;
  boundaryLogo?: string;
}

/** Extra content for a dedicated /projects/<id>/ page. */
export interface Feature {
  /** My role, as the resume states it. */
  role: string;
  facts: { label: string; value: string; href?: string }[];
  diagram: { caption: string; columns: DiagramColumn[] };
  contributions: string[];
  /** Trade-offs need first-hand detail; leave empty (not rendered) until supplied. */
  tradeoffs?: string[];
  confidentiality: string;
  /** Optional image from a public source, always credited and linked. `file` is in src/assets. */
  media?: { file: string; alt: string; credit: string; href: string; caption?: string };
  /** Public write-up of the project, linked from the page header. */
  publicLink?: { label: string; href: string };
  /** Optional interactive figure, shown after the key facts. */
  visual?: LogStreamVisual | GatewayVisual;
  /** Optional phased history, oldest first. */
  evolution?: { phase: string; when?: string; points: string[] }[];
}

export interface CaseStudy {
  id: string;
  /** Present on the flagship studies that get their own page. */
  feature?: Feature;
  title: string;
  /** Shorter title for <title> and meta description when `title` is too long for search results. */
  seoTitle?: string;
  context: string;
  status: 'Shipped' | 'In progress';
  /** Short recognition tag for the home page card. State the exact level (e.g. Shortlist). */
  recognition?: string;
  /** One-line headline outcome for the card. */
  headline: string;
  overview: string;
  problem?: string;
  /** Rendered as an accessible step-by-step flow diagram. */
  architecture?: { caption: string; steps: FlowStep[] };
  decisions?: string[];
  implementation?: string[];
  reliability?: string[];
  outcomes?: string[];
  lessons?: string[];
  stack: string[];
  /** Branch in src/data/journey.ts, to link to the git log. */
  branch?: string;
  /** Thinking orb beside the status, for live or in-progress work only. Colour = branch colour. */
  orb?: { state: 'connecting' | 'composing'; colour: string };
}

export const caseStudies: CaseStudy[] = [
  {
    id: 'alfred',
    feature: {
      role: 'Designed and built it, from prototype to production',
      facts: [
        { label: 'Where', value: 'Latitude Financial Services (client), as Lead SRE at Viable Solutions via Synechron' },
        { label: 'Status', value: 'Live in production since September 2026' },
        { label: 'Platform', value: 'Amazon Bedrock AgentCore, orchestrating AWS DevOps Agent' },
      ],
      diagram: {
        caption: 'Production architecture, simplified. Client systems, data and access controls are deliberately not shown.',
        columns: [
          {
            title: 'Entry points',
            nodes: [
              { label: 'Slack / Teams', detail: 'Ask during an incident' },
              { label: 'Alerts', detail: 'Investigations start automatically' },
              { label: 'IDE', detail: 'Deep investigation' },
              { label: 'Pull requests', detail: 'Blast-radius comments' },
            ],
          },
          { title: 'Orchestrate', nodes: [{ label: 'Alfred orchestrator', detail: 'AgentCore Runtime; Bedrock inference in-account' }] },
          {
            title: 'Investigate in parallel',
            nodes: [
              { label: 'AWS DevOps Agent', detail: 'AWS-side investigation' },
              { label: 'Specialist agents', detail: 'Datadog, Dynatrace, Buildkite, GitHub via AgentCore Gateway' },
              { label: 'Dependency graph', detail: 'Deterministic blast radius' },
            ],
          },
          {
            title: 'Answer and learn',
            nodes: [
              { label: 'Timeline and root cause', detail: 'Findings correlated, blind spots declared' },
              { label: 'Knowledge base', detail: 'Updated after every investigation' },
            ],
          },
        ],
      },
      evolution: [
        {
          phase: 'Prototype: a local multi-agent helper',
          when: 'March 2026',
          points: [
            'An orchestrator in the IDE dispatching specialist agents for AWS, Datadog, Buildkite and GitHub over MCP.',
            'A structured investigation loop: recall similar past incidents, triage, form 3 to 5 hypotheses, fan out one hypothesis per agent, correlate, confirm, diagnose, then record what was learned.',
            'Used on real production investigations, which proved the pattern but kept the value on one machine.',
          ],
        },
        {
          phase: 'Production: hosted on Amazon Bedrock AgentCore',
          when: 'September 2026',
          points: [
            'Agents run on AgentCore Runtime, with tools exposed through AgentCore Gateway and AgentCore Memory and Identity services.',
            'Alfred orchestrates AWS DevOps Agent as its AWS specialist, alongside agents for Datadog, Dynatrace, Buildkite and GitHub.',
            'Reachable where engineers already work: Slack and Teams, the IDE, pull requests, and automatically from alerts.',
            'A dependency graph adds blast-radius comments to pull requests.',
          ],
        },
      ],
      contributions: [
        'Designed and built the original multi-agent prototype: orchestrator, specialist agents, MCP integrations and the knowledge-base loop.',
        'Productionised it on Amazon Bedrock AgentCore, with Alfred orchestrating AWS DevOps Agent.',
        'Built the dependency graph behind pull-request blast-radius comments.',
      ],
      tradeoffs: [
        'MCP over CLI tools: one setup and read-only enforcement on the server side, instead of installing and authenticating four CLIs and trusting the prompt. Responses are structured, which also keeps agent context small.',
        'Graph, not model, for blast radius: a deterministic dependency graph decides what a change reaches, so results are citable and cheap. The model only maps a diff onto the graph, ranks risk and explains it.',
        'Declared blind spots over confident answers: every report states what it could not see. That reads as less certain, but a tool that misses something while sounding sure teaches people to stop checking.',
      ],
      confidentiality: 'The production code is internal to the client. This page describes public AWS services and design principles only; no client data, systems or incidents are shown.',
    },
    title: 'Alfred: a multi-agent AI SRE',
    context: 'Latitude Financial Services (client, via Viable Solutions and Synechron)',
    status: 'Shipped',
    headline: 'Live in production on Amazon Bedrock AgentCore, orchestrating AWS DevOps Agent',
    overview:
      'A multi-agent incident investigator that works across AWS, Datadog, Dynatrace, Buildkite and GitHub in parallel and correlates the findings into one timeline and root cause. It started as a local helper; I took it to production on Amazon Bedrock AgentCore.',
    problem:
      'Diagnosing an incident meant stitching together several platforms by hand while it was still burning. That skill sat with a few engineers, and what they worked out was rarely written down, so the same failures were solved again later.',
    architecture: {
      caption: 'High-level flow. Client-specific details intentionally omitted.',
      steps: [
        { label: 'Entry points', detail: 'Slack/Teams, alerts, IDE, pull requests' },
        { label: 'Orchestrator', detail: 'Amazon Bedrock AgentCore' },
        { label: 'Specialists in parallel', detail: 'AWS DevOps Agent, Datadog, Dynatrace, Buildkite, GitHub' },
        { label: 'Answer', detail: 'Timeline, root cause, blast radius' },
      ],
    },
    decisions: [
      'An orchestrator with one specialist agent per platform, run in parallel, one hypothesis per dispatch.',
      'AWS DevOps Agent as the AWS specialist, orchestrated alongside Alfred’s own agents.',
      'Inference through Amazon Bedrock inside the company AWS account.',
    ],
    implementation: [
      'Orchestrator and specialist agents on AgentCore Runtime; tools through AgentCore Gateway.',
      'Integrations with AWS (via AWS DevOps Agent), Datadog, Dynatrace, Buildkite and GitHub.',
      'Dependency graph for pull-request blast radius.',
    ],
    reliability: [
      'Read-only, enforced in three layers: agent instructions, connector and gateway configuration, and IAM.',
      'Inference stays inside the company AWS account.',
      'Every investigation enriches a reviewed knowledge base, so fixes are not rediscovered.',
    ],
    outcomes: [
      'Live in production since September 2026.',
      'Used from Slack and Teams, the IDE, pull requests, and automatically from alerts.',
      'Blast-radius comments on pull requests from the dependency graph.',
    ],
    // TODO: measured outcomes (e.g. time to diagnosis, investigations per month) when available.
    stack: ['Amazon Bedrock AgentCore', 'AWS DevOps Agent', 'MCP', 'Datadog', 'Dynatrace', 'Buildkite', 'GitHub'],
    branch: 'ai',
    orb: { state: 'connecting', colour: 'teal' },
  },
  {
    id: 'claude-bedrock-proxy',
    feature: {
      role: 'Designed and built it, from security assessment to production',
      facts: [
        { label: 'Where', value: 'Latitude Financial Services (client), as Lead SRE at Viable Solutions via Synechron' },
        { label: 'Status', value: 'Live in production since November 2026' },
        { label: 'Platform', value: 'Amazon Bedrock, API Gateway and AWS Lambda, defined in Terraform' },
      ],
      visual: {
        kind: 'gateway',
        clients: [
          { label: 'VS Code Copilot', detail: 'Chat and CLI', logos: ['visual-studio-code'] },
          { label: 'GitHub Copilot app', detail: 'BYOK', logos: ['github-copilot'] },
          { label: 'Claude Code', detail: 'Bedrock-format route', logos: ['claude-icon'] },
          { label: 'Xcode', detail: 'Per-developer key', logos: ['xcode'] },
          { label: 'Android Studio', detail: 'Per-developer key', logos: ['android-icon'] },
        ],
        gateway: { label: 'AI gateway', detail: 'API Gateway and Lambda', logos: ['aws-api-gateway', 'aws-lambda'] },
        checks: [{ label: 'Auth' }, { label: 'Allow-list' }, { label: 'Guardrail', block: true }, { label: 'Budget' }],
        providers: [
          { label: 'Anthropic', detail: 'Claude models', logos: ['anthropic-icon'] },
          { label: 'OpenAI', detail: 'GPT models', logos: ['openai-icon'] },
        ],
        observe: { label: 'Metrics and logs', detail: 'CloudWatch into Datadog dashboards', logos: ['aws-cloudwatch', 'datadog'] },
        boundary: 'Company AWS account · Amazon Bedrock',
        boundaryLogo: 'aws-bedrock',
      },
      diagram: {
        caption: 'Production architecture, simplified. Client systems, data and access controls are deliberately not shown.',
        columns: [
          {
            title: 'Entry points',
            nodes: [
              { label: 'GitHub Copilot', detail: 'VS Code Chat and CLI, and the Copilot app (BYOK)' },
              { label: 'Claude Code', detail: 'Bedrock-format route, per-developer key' },
              { label: 'Xcode and Android Studio', detail: 'Per-developer keys' },
            ],
          },
          { title: 'Gateway', nodes: [{ label: 'API Gateway and Lambda', detail: 'In-VPC, buffered and streaming paths' }] },
          {
            title: 'Enforce',
            nodes: [
              { label: 'Authentication', detail: 'Constant-time token check' },
              { label: 'Policy', detail: 'Model allow-list and a server-side guardrail on every request' },
              { label: 'Budget', detail: 'Per-user weekly allowance' },
            ],
          },
          {
            title: 'Model and observe',
            nodes: [
              { label: 'Amazon Bedrock', detail: 'Converse and ConverseStream through private VPC endpoints' },
              { label: 'Logging and dashboards', detail: 'Encrypted invocation logs, PII masked in log views, usage dashboards' },
            ],
          },
        ],
      },
      evolution: [
        {
          phase: 'Control baseline',
          when: 'September 2026',
          points: [
            'Turned an internal AI security assessment into a Terraform control baseline: customer-managed KMS key, encrypted invocation logging with PII masked in log views, a guardrail, private VPC endpoints and security alarms.',
          ],
        },
        {
          phase: 'Proxy and streaming',
          when: 'October 2026',
          points: [
            'Translated the OpenAI chat-completions API into Bedrock Converse and back, including tool calling, image input and 1M-token context.',
            'Added response streaming through API Gateway and Lambda Web Adapter for long agentic sessions.',
            'Enabled newer Anthropic and OpenAI models, with reasoning effort set per model.',
          ],
        },
        {
          phase: 'Production',
          when: 'November 2026',
          points: [
            'Per-developer API keys for cost attribution, weekly budgets and usage reporting.',
            'Reused the baseline for a separate document-OCR workload that calls Bedrock directly under the same guardrail.',
          ],
        },
      ],
      contributions: [
        'Designed the control baseline from the security assessment and built it as reusable Terraform modules.',
        'Built the OpenAI-to-Bedrock translation layer in Python, buffered and streaming.',
        'Built per-developer keys, budgets, usage reporting and dashboards.',
        'Took it from sandbox to non-production to production.',
      ],
      tradeoffs: [
        'Measured ceilings over guessed ones: output limits come from measured generation rates on large, realistic prompts. A ceiling turned out to be a cliff, not a slope: too low a cap returned no answer at all, not a shorter one.',
        'Streaming over a simpler buffered path: more moving parts, but long agentic responses finish instead of hitting gateway timeouts.',
        'Declared gaps over silent ones: known limitations, such as the guardrail not assessing tool content, are documented as accepted risks rather than hidden.',
      ],
      confidentiality: '* Aggregate usage only. The production code is internal to the client. This page describes public AWS services and design principles only; no client data or systems are shown.',
    },
    seoTitle: 'Governed AI gateway on Amazon Bedrock',
    title: 'A governed AI gateway on Amazon Bedrock',
    context: 'Latitude Financial Services (client, via Viable Solutions and Synechron)',
    status: 'Shipped',
    headline: 'Live in production: 100k+ requests from 30+ developers in its first month, through one governed endpoint for Anthropic and OpenAI models',
    overview:
      'Developers wanted frontier models in the tools they already use. At a regulated financial services company that only works if security controls hold whether or not the caller cooperates. I built an AI gateway over Amazon Bedrock that is the only Bedrock caller in its account, so every request passes the same guardrail, model allow-list and network path, whichever tool sent it.',
    problem:
      'Developers wanted Anthropic and OpenAI models in their editors and coding agents, but the controls an AI security assessment demands (guardrails, approved models only, private networking, auditable logs, cost attribution) cannot be left to each client to apply.',
    decisions: [
      'An OpenAI-compatible API, so GitHub Copilot, Xcode and Android Studio can call it without client changes, plus a Bedrock-format route for Claude Code.',
      'The gateway is the only Bedrock caller in the account, so controls apply without caller cooperation.',
      'GitHub holds only an opaque bearer token; AWS request signing stays inside the account.',
      'Translate to Bedrock’s native Converse API rather than use Bedrock’s own OpenAI-compatible endpoint, which the security assessment did not permit.',
    ],
    reliability: [
      'Server-side guardrail and model allow-list applied to every request.',
      'No internet route from the gateway: calls to Bedrock go through private VPC endpoints and inference stays inside the company AWS account. The API only accepts corporate networks and valid keys.',
      'Encrypted invocation logs with PII masked in log views; per-developer attribution and weekly budgets.',
      'Infrastructure as code with automated tests in CI.',
    ],
    outcomes: [
      'First month of usage: 100k+ requests from 30+ developers.*',
      '~18.7B prompt tokens processed, 96% of them served from cache.*',
      'The guardrail blocked 440+ unsafe requests and masked sensitive data in 1,380+ responses.*',
      'Zero stream deadline overruns across long agentic requests.*',
      'Live in production since November 2026, with streaming enabled.',
      'Anthropic and OpenAI models available in GitHub Copilot, Claude Code, Xcode and Android Studio through one governed gateway.',
      'Usage attributed per developer, with budgets and dashboards.',
    ],
    stack: ['Amazon Bedrock', 'Bedrock Guardrails', 'API Gateway', 'AWS Lambda (Python)', 'Terraform', 'AWS KMS', 'Datadog', 'Buildkite', 'GitHub Copilot'],
    branch: 'bedrock',
    orb: { state: 'connecting', colour: 'orange' },
  },
  {
    id: 'buildkite-golden-ami',
    feature: {
      role: 'Proposed, designed and led it end to end: architecture, code, rollout, change management and handover',
      facts: [
        { label: 'Where', value: 'Latitude Financial Services (client), as Lead SRE at Viable Solutions via Synechron' },
        { label: 'Status', value: 'Complete: all 68 queues across 41 AWS accounts on the Golden AMI, December 2026' },
        { label: 'Timeline', value: 'July to December 2026; production in two change windows in October' },
        { label: 'Platform', value: 'EC2 Image Builder, AWS Service Catalog, CloudFormation and Terraform, on the Buildkite Elastic CI Stack' },
      ],
      diagram: {
        caption: 'Pipeline from image to verified queue, simplified. Account names, repositories and identifiers are deliberately not shown.',
        columns: [
          {
            title: 'Build the image',
            nodes: [
              { label: 'Vendor base AMI', detail: 'Elastic CI on Amazon Linux 2023' },
              { label: 'EC2 Image Builder', detail: 'Adds CrowdStrike Falcon' },
              { label: 'Share and publish', detail: 'To every account, ID in SSM' },
            ],
          },
          {
            title: 'Template',
            nodes: [{ label: 'Service Catalog product', detail: 'CloudFormation, IMDSv2 required' }],
          },
          {
            title: 'Fleet as code',
            nodes: [
              { label: 'YAML per account', detail: 'AMI pinned, reviewed as a diff' },
              { label: 'Terraform module', detail: 'Every parameter explicit' },
              { label: 'Gate per account', detail: 'Apply only what changed' },
            ],
          },
          {
            title: 'Prove it',
            nodes: [
              { label: 'AMI verify', detail: 'Live ASGs on the Golden AMI' },
              { label: 'Canary build', detail: 'Real job on every queue' },
            ],
          },
        ],
      },
      evolution: [
        {
          phase: 'Fix the image factory first',
          when: 'July 2026',
          points: [
            'The AMI factory had failed 54 builds in a row and could not deploy since AWS retired Inspector Classic. I fixed both, added a Buildkite Golden AMI pipeline with CrowdStrike Falcon, and removed a deprecated scanner.',
            'Adding the new image type overwrote the shared ECS image pipeline. Caught within two days and fixed with one Image Builder pipeline per image type.',
            'CIS hardening broke the agents (noexec /tmp, a restrictive umask). The vendor confirmed it is not yet supported, so CIS came out of the CI image as a documented, time-boxed gap.',
          ],
        },
        {
          phase: 'New template and fleet as code',
          when: 'July 2026',
          points: [
            'Moved the product template across 28 upstream Elastic CI releases and made IMDSv2 required at launch.',
            'Built a new Terraform repository that imports every existing queue and manages it through Service Catalog. The first plan imported every queue with zero adds and zero destroys.',
          ],
        },
        {
          phase: 'Sandbox and non-production',
          when: 'August to September 2026',
          points: [
            'Most of the 19 rollout blockers surfaced here, each root caused and fixed in the tool rather than by hand.',
            'Discovery against the AWS APIs found 5 non-production accounts that were on no one’s list.',
            'Shipped two minimal hotfix releases for a region bug, and added a canary build after every apply. Non-production finished with every queue green.',
          ],
        },
        {
          phase: 'Production',
          when: 'October 2026',
          points: [
            'Two change windows, 20 accounts and 27 queues, in risk-ordered batches with a go/no-go between them.',
            'Two first-apply failures, both rolled back or rejected before any change and fixed inside the window. The second window finished about two hours early.',
          ],
        },
        {
          phase: 'The IMDSv1 incident',
          when: 'October 2026',
          points: [
            'The day after the last window, a platform pipeline failed to find AWS credentials. A shared internal Python library only spoke IMDSv1, which the new agents correctly refuse.',
            'Classified every consumer of the library by risk and shipped the fix across six repositories the same day: library, pipelines and rebuilt base images. The same root cause turned up on ECS and was fixed there too.',
          ],
        },
        {
          phase: 'The last queue',
          when: 'December 2026',
          points: [
            'The Terraform pipeline runs on a queue that also needed the upgrade, so it was done last, by a written manual procedure, once the IMDSv2 fixes had settled. That made 68 of 68.',
          ],
        },
      ],
      contributions: [
        'Proposed the end state and the phased plan, and kept the status page and blocker registry as the project’s single source of truth.',
        'Fixed and extended the AMI factory: Golden AMI pipeline, CrowdStrike upgrade, per-type pipelines and 24 new tests.',
        'Upgraded the product template across 28 upstream releases, enforced IMDSv2 and shipped two hotfix releases.',
        'Created the Terraform repository from scratch: module, account configs, dynamic pipeline, self-healing import, AMI verification and canary.',
        'Root caused every rollout blocker, including latent bugs that had been hiding for years.',
        'Ran change management and both production windows, and led the same-day IMDSv1 incident response.',
        'Delivered the handover, so the team could extend the tool to more accounts without me.',
      ],
      tradeoffs: [
        'Deferred CIS rather than ship a hardened image that breaks CI. CrowdStrike gives runtime protection now, and CIS returns as a one-line change once the vendor supports it.',
        'Every parameter explicit. Service Catalog silently resets any parameter left out of an update to its default, which cleared an IAM policy and locked every user out of a queue in sandbox. 39 handled parameters is verbose but safe.',
        'A pinned AMI rather than the latest from SSM. Less automatic, but every image change is a reviewable diff with a one-line rollback.',
        'Natural instance turnover rather than a forced refresh. Slower to converge, but it never kills a running build.',
        'A canary rather than every team’s pipeline. Practical and auditable, but it misses team-specific paths, which is how the IMDSv1 dependency reached production.',
        'Narrowed scope mid-flight rather than block every account on one account’s Docker issue. The rest came back later through the same tool.',
      ],
      confidentiality: 'Account names, repositories, identifiers and people are omitted. This page describes public AWS and Buildkite services and the design only.',
    },
    seoTitle: 'Golden AMI for a 68-queue CI fleet',
    title: 'Re-platforming a 68-queue CI fleet',
    context: 'Latitude Financial Services (client, via Viable Solutions and Synechron)',
    status: 'Shipped',
    headline: '68 Buildkite queues across 41 AWS accounts moved to one hardened Golden AMI, managed as code, with zero production impact',
    overview:
      'CI agents hold the keys to every production account, and ours were the least protected compute in the estate: seven AMI versions, some on end-of-life Amazon Linux 2, no endpoint security and IMDSv1 open. I built a hardened Golden AMI pipeline and a Terraform control plane for the whole fleet, then rolled it out account by account, each behind its own approval gate and proven by a canary build.',
    problem:
      'Sixty-eight Buildkite agent queues ran five to seven AMI versions, the oldest from 2023, with no CrowdStrike and IMDSv1 allowed, an open path from SSRF to deploy credentials. Each queue was a Service Catalog product changed by hand, with no source of truth or drift detection. An earlier Golden AMI attempt had been reverted, and the AMI factory itself was broken. All of this in regulated financial services, where dozens of teams deploy through these queues every day.',
    decisions: [
      'Layer our components on the vendor’s Elastic CI AMI rather than rebuild Docker, the agent and the scaler from scratch, with the AMI base version matched exactly to the template version. A mismatch crash-looped the agents.',
      'Keep Service Catalog as the unit of management, with Terraform as its single writer, so existing self-service and launch constraints still apply.',
      'One Terraform state per account, so a bad state or lock affects one account.',
      'Declarative imports plus a check that re-imports whenever the product ID in state no longer matches the config.',
      'Plan every account on every build, but upload apply steps only for accounts that changed, each behind its own gate. Production applies only from master.',
      'Risk-ordered batches: a low-traffic pilot first, the highest-risk accounts last, and finally the queue the pipeline runs on.',
    ],
    reliability: [
      'CrowdStrike Falcon baked into the image, running on every agent from boot.',
      'IMDSv2 required at launch with a hop limit of 2, closing the SSRF-to-credentials path.',
      'Off end-of-life Amazon Linux 2, onto Amazon Linux 2023.',
      'Drift shows up in terraform plan; any manual change to a queue becomes visible.',
      'A green plan is not trusted alone: the pipeline asks the API for stack health and forces a re-import when a product is tainted.',
      'Rollback tested as well as roll-forward: old stack Lambdas are patched before each update, so a CloudFormation rollback takes seconds instead of an hour.',
      'Least privilege: post-apply checks were rewritten to need only Describe permissions rather than widening the deployer role.',
    ],
    outcomes: [
      '68 of 68 queues across 41 AWS accounts on the Golden AMI.',
      'AMI versions in the fleet: 7 down to 1.',
      'Endpoint security on CI agents: 0% to 100%, with IMDSv2 enforced everywhere.',
      'No customer or build impact across two production windows and 27 queues.',
      'Jobs placed on an instance 43.5% faster on the new AMI (Datadog, two-week comparison).',
      'terraform plan on master: no changes across all 40 managed accounts.',
      'Canary builds caught two pre-existing defects that apply-and-verify alone would have shipped to production.',
      'Another engineer used the tool independently to onboard further accounts.',
    ],
    lessons: [
      'Read a platform’s update semantics before automating it: “omitted means default” was the most dangerous behaviour in the project.',
      'A green Terraform plan is not a healthy system.',
      'Rollback paths need testing too.',
      'Security controls surface old debt; budget for it.',
      'Take inventory from the API, not the spreadsheet.',
      'Make the verification the evidence.',
    ],
    stack: ['EC2 Image Builder', 'AWS Service Catalog', 'CloudFormation', 'Terraform', 'Buildkite Elastic CI Stack', 'Amazon Linux 2023', 'CrowdStrike Falcon', 'IMDSv2', 'AWS Lambda (Python)', 'Datadog'],
    branch: 'golden',
  },
  {
    id: 'observability-migrations',
    feature: {
      role: 'Migrated at Cvent and at Latitude',
      visual: {
        kind: 'log-stream',
        sink: 'Datadog',
        sources: [
          { label: 'Splunk', org: 'Cvent', perWeek: 880_000_000, display: '~880M a week' },
          { label: 'Sumo Logic', org: 'Latitude', perWeek: 20_000_000, display: '20M+ a week' },
        ],
      },
      facts: [
        { label: 'Cvent', value: '~880M log events per week, Splunk to Datadog (completed)' },
        { label: 'Latitude', value: '20M+ log events per week, Sumo Logic to Datadog (completed)' },
        { label: 'Standards', value: 'SLI/SLO and instrumentation standards for Java microservices' },
        { label: 'Also', value: "Moved a newly acquired company to Datadog (10+ dashboards)" },
      ],
      diagram: {
        caption: 'Generalised before-and-after for both migrations.',
        columns: [
          { title: 'Sources', nodes: [{ label: 'Microservices', detail: 'Java services and more' }, { label: 'Business systems', detail: 'Including payment logs' }] },
          { title: 'Before', nodes: [{ label: 'Splunk', detail: 'Cvent' }, { label: 'Sumo Logic', detail: 'Latitude' }] },
          { title: 'Ingest', nodes: [{ label: 'Datadog log pipelines', detail: 'Grok parsing' }] },
          { title: 'Operate', nodes: [{ label: 'Logs, metrics, traces', detail: 'One platform' }, { label: 'Monitors and dashboards', detail: 'SLIs/SLOs' }] },
        ],
      },
      contributions: [
        'Cvent: migrated ~880M log events per week from Splunk to Datadog.',
        'Cvent: owned SLI/SLO and custom instrumentation standards for Java microservices.',
        "Cvent: led a newly acquired company's move to Datadog (10+ dashboards).",
        'Latitude: migrated 20M+ log events per week from Sumo Logic to Datadog, including Grok parsing pipelines and detection monitors.',
      ],
      // TODO: trade-offs (cutover strategy, dual-running, cost, retention) — needs first-hand detail.
      confidentiality: 'Pipelines and monitors are described by purpose only; log content and client system names are omitted.',
    },
    title: 'Large-scale observability migrations',
    context: 'Cvent (Splunk to Datadog) · Latitude (Sumo Logic to Datadog)',
    status: 'Shipped',
    headline: '~880M and 20M+ log events per week moved to Datadog',
    overview:
      'Two log platform migrations to Datadog, both completed: one at Cvent, and one at Latitude Financial Services (client, via Viable Solutions and Synechron).',
    problem:
      'Logs, metrics and traces split across platforms make incidents slower to diagnose. Both migrations consolidate them for single-pane dashboards.',
    architecture: {
      caption: 'Before and after, simplified.',
      steps: [
        { label: 'Services and payment systems', detail: 'Log producers' },
        { label: 'Splunk / Sumo Logic', detail: 'Previous log platforms' },
        { label: 'Datadog pipelines', detail: 'Grok parsing for payment logs' },
        { label: 'Datadog', detail: 'Logs, metrics and traces; monitors and dashboards' },
      ],
    },
    implementation: [
      'Cvent: migrated ~880M log events per week from Splunk to Datadog, unifying logs, metrics and traces on one platform.',
      "Cvent: owned SLI/SLO and custom instrumentation standards for Java microservices, and led a newly acquired company's move to Datadog (10+ dashboards).",
      'Latitude: migrated 20M+ log events per week from Sumo Logic to Datadog, with Grok parsing pipelines for payment logs.',
    ],
    decisions: [
      'One platform for logs, metrics and traces instead of separate tools.',
      'Parse at ingest with Grok pipelines, so payment logs arrive as structured fields.',
      'Standards alongside the move: SLI/SLO and instrumentation standards for Java microservices (Cvent).',
    ],
    reliability: ['Detection monitors for anomalies in payment transaction flows (Latitude).'],
    outcomes: [
      'Cvent: logs, metrics and traces on one platform.',
      'Latitude: migration complete; 20M+ log events per week now on Datadog.',
    ],
    // TODO: measured effect at Latitude (e.g. MTTR before/after) when available.
    // TODO: decisions/trade-offs (cutover strategy, cost) and lessons learned not on the resume.
    stack: ['Datadog', 'Splunk', 'Sumo Logic', 'Grok parsing', 'SLIs/SLOs'],
    branch: 'cvent',
  },
  {
    id: 'netflix-game-launch',
    feature: {
      role: 'SRE lead',
      facts: [
        { label: 'Game', value: 'Up to six players impersonate each other with AI face and voice swapping' },
        { label: 'Launch', value: '50k+ concurrent users in the first 10 minutes' },
        { label: 'Platform', value: 'Kubernetes with GPU workloads, monitored in Grafana (NVIDIA DCGM)' },
        { label: 'Recognition', value: 'D&AD Awards 2025 Shortlist, Gaming & Virtual Worlds; credited as Engineering Lead', href: 'https://www.dandad.org/work/d-ad-awards-archive/its-whats-inside' },
      ],
      media: {
        file: 'netflix-its-whats-inside.png',
        alt: 'A node-based AI workflow that animates a source portrait to follow the expressions of a driving video, with the movement input and the generated output side by side.',
        credit: 'AKQA',
        href: 'https://www.akqa.com/work/netflix/its-whats-inside-the-game/',
        caption: 'From AKQA\'s write-up: a face (right) animated to follow a movement input (left).',
      },
      publicLink: { label: 'See the project on AKQA.com', href: 'https://www.akqa.com/work/netflix/its-whats-inside-the-game/' },
      diagram: {
        caption: 'Simplified platform view.',
        columns: [
          { title: 'Traffic', nodes: [{ label: 'Players', detail: 'Launch-day demand' }] },
          { title: 'Platform', nodes: [{ label: 'Kubernetes clusters', detail: 'Designed for launch scale' }, { label: 'GPU workloads', detail: 'AI face transformation' }] },
          { title: 'Observe', nodes: [{ label: 'NVIDIA DCGM', detail: 'GPU metrics' }, { label: 'Grafana', detail: 'Dashboards' }] },
        ],
      },
      contributions: [
        'Led SRE for the launch.',
        'Designed the Kubernetes clusters that scaled to 50k+ concurrent users in the first 10 minutes.',
        'Included Grafana monitoring of NVIDIA DCGM GPU metrics.',
      ],
      // TODO: trade-offs (scaling approach, capacity planning, cost vs headroom) — needs first-hand detail.
      confidentiality: 'Infrastructure is described at a high level; capacity figures beyond the public launch number are omitted.',
    },
    title: "It's What's Inside: The Game",
    context: 'AKQA · for Netflix',
    status: 'Shipped',
    recognition: 'D&AD 2025 Shortlist',
    headline: '50k+ concurrent users in the first 10 minutes',
    overview:
      "A Netflix game where up to six players impersonate each other using AI face and voice swapping. I led SRE for its launch, including the Kubernetes platform it ran on.",
    problem:
      'A public launch concentrates traffic into the first minutes, and the AI workload depends on GPUs, so the platform had to scale fast and GPU health had to be visible.',
    architecture: {
      caption: 'High-level view of the platform and its monitoring.',
      steps: [
        { label: 'Players', detail: 'Launch traffic' },
        { label: 'Kubernetes clusters', detail: 'Designed to scale for launch' },
        { label: 'GPU workloads', detail: 'AI face transformation' },
        { label: 'Grafana', detail: 'NVIDIA DCGM GPU metrics' },
      ],
    },
    implementation: [
      'Led SRE for the launch.',
      'Designed the Kubernetes clusters for launch-day scale.',
      'Set up Grafana monitoring of NVIDIA DCGM GPU metrics.',
    ],
    decisions: [
      'Kubernetes as the platform for the GPU-backed game workloads.',
      'GPU health tracked through NVIDIA DCGM metrics in Grafana.',
    ],
    reliability: ['GPU metrics (NVIDIA DCGM) monitored in Grafana.'],
    outcomes: [
      'Clusters scaled to 50k+ concurrent users in the first 10 minutes of launch.',
      'Shortlisted at the D&AD Awards 2025 in Gaming & Virtual Worlds, with Naman Kumar credited as Engineering Lead.',
    ],
    // TODO: decisions/trade-offs and lessons learned not on the resume.
    stack: ['Kubernetes', 'GPU', 'Grafana', 'NVIDIA DCGM'],
    branch: 'netflix',
  },
];
