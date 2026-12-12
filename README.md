# BowspiritTech

A publicly hosted personal engineering portfolio and live AWS systems platform at **[bowspirittech.com](https://bowspirittech.com)** — built end-to-end in TypeScript to showcase full-stack engineering, ERP/WMS/manufacturing systems architecture, cloud infrastructure, automated testing, and interactive serverless games.

## What's Live Today

1. **Multi-Page Portfolio & AWS Architecture Showcase (`apps/web`)**
   - Flagship Systems, Skills & Domain Matrix, Experience & Education, and live AWS Architecture overview.
   - Deployed to a private S3 bucket behind **CloudFront OAC**, free **ACM TLS**, and **CloudFront Security Headers** (HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`).
2. **Email-Verified Insider Engineering Lab & True Server-Gated Content (`apps/api`, `BowspiritAuthStack`, `BowspiritGameStack`)**
   - Email-first sign-in/sign-up flow backed by **Amazon Cognito** (6-digit email verification) with Post-Confirmation Lambda → **Amazon SNS** visitor alerts.
   - Direct contact email, personal About Me bio, and Architecture Decision Records (ADRs) are stored in an encrypted, private **S3 bucket** (never in GitHub or the frontend JS bundle) and served strictly via `GET /insider/content` after Cognito JWT validation.
   - Authenticated **Bug Report & Feedback** modal (`POST /feedback` behind Cognito JWT) persists reports to DynamoDB and triggers instant **Amazon SNS** email alerts.
   - Interactive **2D Sheet Cut Optimizer** (4×8 ft multi-sheet kerf-aware nesting demo) and **ERP Event / DLQ Replay Sandbox**.
3. **Isolated Serverless Gaming Platform (`apps/gaming/*`)**
   - **Bowspirit Blackjack** — Server-shuffled 3:2 Blackjack (guest trial hand carries exact net balance into Cognito signup).
   - **Bowspirit Cabinet Factory (In Testing)** — Turn-based supply-chain & manufacturing simulation with competing vendors (**American Particle Board**, **Vietnamese Plywood**, **American Plywood**), crew hiring & daily payroll, fixed building lease, CapEx plant upgrades (In-House 2D Cut Optimizer, Barcode WMS Scanners, Automated EDI 856/810), and daily supply-chain market events.
   - **Shared DynamoDB Wallet, Unified Leaderboard & 10-Minute Refill Cron** — All games share one persisted DynamoDB player ledger via atomic updates, feed a single expandable **Unified Leaderboard** showing per-game earnings breakdowns, and use an **EventBridge** 10-minute cron to refill 0-credit players back to 1,000 credits via a sparse GSI (`OutOfCreditsIndex`).
4. **CloudWatch Observability & Alerting (`BowspiritObservabilityStack`)**
   - Operational CloudWatch Dashboard (`BowspiritTech-Operations`) tracking 24h KPIs, API Gateway `4xx`/`5xx` traffic, Lambda invocations, **P99 tail latency**, DynamoDB throughput, and inline **Logs Insights** error queries.
   - 6 Free-Tier M-of-N (`2 of 3`, `NOT_BREACHING`) metric alarms routing to a dedicated `bowspirit-ops-alerts` **Amazon SNS** topic ($0.00/mo inside AWS Free Tier).
5. **Automated Testing & Keyless CI/CD (`Vitest`, `GitHub Actions`, `AWS OIDC`)**
   - **Vitest** unit test suites across pure game engines, 2D sheet-nesting geometry, and **AWS CDK template security assertions** (`aws-cdk-lib/assertions`).
   - GitHub Actions runs `npm run lint` + `npm test` + Vite production build before assuming a short-lived IAM role pinned to immutable GitHub repo/owner IDs via OIDC (zero static AWS keys).

## Monorepo Layout

```text
BowspiritTech/
├── apps/
│   ├── web/              # Static portfolio & Insider Lab frontend (React + Vite + TS)
│   ├── api/              # Portfolio APIs (Cognito triggers, email check, private S3 content)
│   └── gaming/           # Dedicated self-contained Gaming Platform (shared DynamoDB wallet)
│       ├── api/          # @bowspirit/gaming-api — Shared wallet ledger, cron, Blackjack, Cabinet Factory
│       └── web/          # @bowspirit/gaming-web — Lazy-loaded game registry & UI modules
├── packages/
│   └── shared/           # @bowspirit/shared — End-to-end TypeScript contracts
├── infra/                # AWS CDK (TypeScript) stacks + CDK security assertion tests
├── .github/workflows/    # CI (PR lint/test/build/synth) & CD (keyless OIDC prod deploy)
└── docs/
    ├── ROADMAP.md              # Phased project plan & live status
    └── AWS_GETTING_STARTED.md  # Safe Day-1 AWS account & billing guardrail setup
```

## Common Commands

```bash
npm run dev:web   # Start local Vite dev server
npm run lint      # Type-check all 6 workspaces
npm test          # Run all Vitest unit tests (engines, nesting, CDK security assertions)
npm run build     # Build all workspaces + code-split production web bundle
```

## Documentation

- [Project Roadmap](./docs/ROADMAP.md)
- [AWS Getting Started Checklist](./docs/AWS_GETTING_STARTED.md)
