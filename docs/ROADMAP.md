# BowspiritTech — Project Roadmap

A broad-strokes, phased plan designed to **ship something live early** while progressively building real-world AWS, ERP/event-driven, and FinTech skills within a **<$30/month** budget.

---

## Tech Stack (Unified TypeScript)

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Frontend** | React + Vite + TypeScript | Fast, familiar, clean static deploy to S3 + CloudFront |
| **Backend** | Node.js + TypeScript | Shared types with frontend; great AWS Lambda & container support |
| **Infrastructure as Code** | AWS CDK (TypeScript) | Define all AWS resources in TypeScript—type-safe and interview-ready |
| **CI/CD** | GitHub Actions + AWS OIDC | Industry-standard keyless deployments (no static AWS keys in GitHub) |
| **Databases** | DynamoDB + RDS PostgreSQL | Learn both NoSQL (events/leaderboard) and ACID SQL (FinTech ledger) |

---

## Phased Build Plan

### Phase 0 — Local Repo & Safe AWS Account Setup
- [x] Initialize `BowspiritTech` monorepo structure
- [x] Register custom domains via Cloudflare (`bowspirittech.com` primary, `bowspiritconsulting.com` redirect)
- [x] Push initial commit to public GitHub repository (`zachMtech/BowspiritTech`)
- [x] Install AWS CLI v2 locally (`aws-cli/2.43.7`)
- [ ] Create AWS account with MFA + **AWS Budgets billing alerts** ($5 / $15 / $25)
- [ ] Configure AWS CLI credentials + bootstrap AWS CDK

> See [AWS_GETTING_STARTED.md](./AWS_GETTING_STARTED.md) for the step-by-step checklist.

---

### Phase 1 — Bio Site Live on AWS (Foundation)
**Goal:** Get a polished personal site live on HTTPS with automated deploys on push to `main`.

- **Frontend (`apps/web`):**
  - Hero & Bio section
  - Experience & Architecture Case Studies (ERP, Manufacturing, WMS — anonymized, impact-focused)
  - Skills & Links (GitHub, LinkedIn, Resume)
  - Navigation shell ready for upcoming Lab modules + an "Architecture" view
- **AWS & DNS Infrastructure (`infra` + Cloudflare):**
  - **S3** (private bucket) + **CloudFront** (CDN, HTTPS, Origin Access Control)
  - **Amazon Cognito User Pool** (10,000 MAUs free forever — email verification + verified visitor directory for the Insider Portal)
  - **ACM (`us-east-1`)** free SSL certificate validated via **Cloudflare DNS**
  - **Cloudflare DNS** pointing `bowspirittech.com` / `www` to CloudFront + 301 Redirect Rule from `bowspiritconsulting.com` → `https://bowspirittech.com`
  - **GitHub Actions** workflow using **IAM OIDC** to build and deploy automatically
- **Target Cost:** ~$0–$2/mo

---

### Phase 2 — Manufacturing & ERP Event-Driven Lab
**Goal:** Showcase core strengths in ERP/WMS consulting and asynchronous systems engineering.

- **Interactive Features:**
  - Trigger simulated ERP events (Sales Order Created → Inventory Reserved → Work Order Released → Shipment Confirmed)
  - Toggle "chaos" modes (transient failures, duplicate deliveries, poison messages) to demonstrate resilience
  - Live event trace timeline + Dead-Letter Queue (DLQ) inspector & replay button
- **AWS Services Learned:**
  - **API Gateway + Lambda** (REST/HTTP API)
  - **Amazon EventBridge** (event bus + routing rules)
  - **Amazon SQS + DLQ** (decoupled worker queues + failure isolation)
  - **DynamoDB** (event log & projection state)
  - **CloudWatch** (structured JSON logging, correlation IDs, basic alarm)
- **Interview Themes:** Outbox pattern, idempotent consumers, eventual consistency, ERP decoupling, observability.
- **Target Cost:** ~$1–$3/mo (serverless pay-per-use)

---

### Phase 3 — FinTech Ledger & Settlement Sandbox
**Goal:** Build and demonstrate real FinTech backend rigor (correctness, auditability, concurrency).

- **Interactive Features:**
  - Interactive **double-entry ledger** (debits always equal credits; append-only immutable entries)
  - Simulated payment lifecycle: Authorize/Hold → Capture → Settle → Refund
  - Retry simulator proving **idempotency keys** prevent double charges
  - Automated batch reconciliation job exporting settlement reports
- **AWS Services Learned:**
  - **VPC Networking** (public/private subnets, security groups)
  - **RDS PostgreSQL** (ACID transactions, row locking, Prisma or Drizzle migrations)
  - **SQS FIFO** (strict message ordering & deduplication)
  - **AWS Secrets Manager** (database credentials without hardcoding)
  - **EventBridge Scheduler + S3 Pre-signed URLs** (scheduled reconciliation report generation & secure download)
- **Interview Themes:** Why relational ACID matters for money, immutable ledgers vs. mutable balances, race conditions, idempotency, reconciliation.
- **Target Cost:** Free Tier for first 12 months (`db.t4g.micro`), ~$12–$15/mo thereafter.

---

### Phase 4 — The Arcade & Fun / AI Experiments
**Goal:** Show personality, frontend craft, and curiosity.

- **Interactive Features:**
  - **Custom-Skinned Flappy Bird** (HTML5 Canvas in React — e.g., warehouse/drone or custom Bowspirit theme)
  - Global high-score leaderboard with lightweight server-side score verification
  - *(Stretch)* **AI / Automation Lab** — e.g., an interactive "Ask my Architecture" assistant or agentic workflow demo (Amazon Bedrock or LLM API)
- **AWS Services Learned:**
  - **DynamoDB** (single-table design with GSI for leaderboards)
  - Signed session tokens on Lambda (basic anti-cheat)
  - *(Stretch)* **Amazon Bedrock** / serverless streaming responses
- **Target Cost:** ~$0–$2/mo

---

## Guiding Principles
1. **Everything in code:** No mystery click-ops resources left undocumented—if it lives in AWS, define it in `infra/`.
2. **Real security hygiene:** Least-privilege IAM roles, no committed secrets, OIDC over long-lived keys, billing alerts first.
3. **Keep proprietary work separate:** Showcase patterns, architecture, and lessons learned without exposing any employer code or data.
4. **Ship incrementally:** Every phase ends with a live, demo-ready URL.
