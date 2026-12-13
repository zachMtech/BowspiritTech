# BowspiritTech — Project Roadmap

A phased plan designed to **ship live early** while progressively building real-world AWS, ERP/WMS/manufacturing, and full-stack cloud engineering skills within a **<$25/month** budget (actual spend to date: **$0.00/mo** inside AWS Free Tier).

---

## Tech Stack (Unified TypeScript)

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Frontend** | React 19 + Vite 6 + TypeScript | Fast code-split SPA deployed to private S3 + CloudFront OAC |
| **Backend** | AWS Lambda (Node.js 22, ARM64) + TypeScript | Shared `@bowspirit/shared` contracts with frontend; pay-per-use |
| **Infrastructure as Code** | AWS CDK v2 (TypeScript) | Type-safe stacks (`Auth`, `Cert`, `Web`, `Cicd`, `Game`, `Observability`) + assertion tests |
| **Testing** | Vitest + `aws-cdk-lib/assertions` | Pure game engine tests, geometry invariants, and CDK security checks |
| **CI/CD** | GitHub Actions + AWS OIDC | Keyless deployments pinned to immutable GitHub repo IDs (zero static keys) |
| **Data & Auth** | Cognito + DynamoDB + Private S3 + EventBridge + SNS | True server-gated content, sparse-GSI cron refills, email signup alerts |

---

## Phased Build Status

### Phase 0 — Local Repo & Safe AWS Foundation ✅ Complete
- [x] Initialize `BowspiritTech` TypeScript monorepo (`apps/web`, `apps/api`, `apps/gaming/*`, `packages/shared`, `infra`)
- [x] Register custom domains via Cloudflare (`bowspirittech.com` primary, `bowspiritconsulting.com` 301 redirect)
- [x] Configure AWS SSO (`bowspirit-admin`) + **$25/mo AWS Budget** alert guardrail + CDK bootstrap

### Phase 1 — Live Portfolio, Auth & Security Hardening ✅ Complete
- [x] Multi-page portfolio (Home, Flagship Systems, Skills Matrix, Experience & Education, AWS Architecture, Insider Lab, Gaming Hub)
- [x] Private S3 + CloudFront OAC + ACM TLS + `ResponseHeadersPolicy.SECURITY_HEADERS` (HSTS, nosniff, SAMEORIGIN)
- [x] Amazon Cognito User Pool with 6-digit email verification, email-first smart routing, and Post-Confirmation Lambda → SNS signup alerts
- [x] True server-gated personal bio & ADRs in encrypted Private S3 served only via Cognito JWT (`GET /insider/content`)
- [x] API Gateway HTTP API rate throttling (`10 req/s`, burst `20`) & strict origin CORS allowlists
- [x] Keyless GitHub Actions OIDC auto-deploy on push to `main` + Google Search Console sitemap indexing
- [x] Vitest unit tests + CDK security assertions wired as required gates in both CI and CD workflows

### Phase 2 — Interactive Manufacturing & Gaming Platform 🚧 Active (In Testing)
- [x] Isolated `apps/gaming/api` & `apps/gaming/web` workspaces with config-driven `React.lazy()` game registry
- [x] Shared DynamoDB player credit ledger + EventBridge 10-minute refill cron (`OutOfCreditsIndex` sparse GSI)
- [x] **Bowspirit Blackjack** with server-side deck shuffle, guest trial balance carryover, and live Chip Leaders
- [x] **Cabinet Factory (Part 1)** — Purchasing (American Particle Board, Vietnamese Plywood, American Plywood), lead times, shop floor builds, customer SLAs & chargebacks
- [x] **Cabinet Factory (Part 2)** — Crew hiring & daily payroll, fixed 25 cr/day Building Lease, CapEx shop upgrades (2D Cut Optimizer yield recovery, Barcode WMS Scanners, Automated EDI 856/810), Reset Plant modal
- [x] **Cabinet Factory (Part 3)** — Daily supply-chain market events (Port Congestion, Domestic Mill Surplus, Big-Box Peak Season, Custom Showroom Surge), ISA-101 semantic color hierarchy, and a **Unified Bowspirit Leaderboard** with click-to-inspect earnings breakdowns across every game
- [x] **Dedicated Gaming Lobby Home (`/gaming`)** — Shared bankroll banner, 4-game selection grid (`?game=` URL routing), and Unified Leaderboard front and center
- [x] **European Roulette & Punto Banco Baccarat** — Full server-side RNG engines, Vitest unit tests, lazy Vite chunks, and automatic Unified Leaderboard earnings tracking via `gameNet`
- [x] Dedicated `https://gaming.bowspirittech.com` subdomain (wildcard `*.bowspirittech.com` ACM TLS + CloudFront alias + Cloudflare DNS-only CNAME)

### Phase 3 — Observability, Transactional Ledger & AI Experiments 🚧 In Progress
- [x] **CloudWatch Observability Stack (`BowspiritObservabilityStack`)** — Operational dashboard (`BowspiritTech-Operations`), Logs Insights error widget, and 6 Free-Tier M-of-N alarms (API 5xx/4xx, Lambda errors, P99 tail latency, DynamoDB throttles) wired to dedicated SNS ops topic
- [ ] **Transactional Ledger & Idempotent Order Processing** — Append-only audit log on RDS PostgreSQL, SQS FIFO deduplication, idempotency keys, and scheduled S3 reconciliation reports
- [ ] **AI-Assisted Architecture & Operations Lab** — Serverless Amazon Bedrock Q&A and operational assistant grounded on repo & telemetry

---

## Guiding Principles
1. **Everything in code:** Every AWS resource is defined in `infra/` and verified by CDK unit assertions.
2. **Real security hygiene:** Least-privilege IAM roles, zero committed secrets, private S3 for personal data, OIDC over static keys, billing alerts first.
3. **Keep docs in sync:** Update `ArchitectureBlueprint.tsx`, `README.md`, and `docs/ROADMAP.md` alongside every architecture milestone.
4. **Ship incrementally:** Every milestone ends with passing Vitest tests and a live, verified production deploy.
