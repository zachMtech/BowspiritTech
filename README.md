# BowspiritTech

A publicly hosted personal engineering portfolio and interactive AWS systems lab—built with TypeScript end to end to showcase full-stack engineering, event-driven ERP/manufacturing architecture, FinTech backend fundamentals, cloud infrastructure, and a bit of fun.

## Vision

Start with a fast, clean **developer bio & experience hub**, then expand into live interactive modules backed by real AWS services so visitors and interviewers can both **use the apps** and **inspect the architecture** running underneath.

### Planned Modules
1. **Bio & Live Architecture Hub** — Background, ERP/WMS/manufacturing architecture highlights, skills, and live AWS health/telemetry for the site itself.
2. **Manufacturing & ERP Event-Driven Pipeline** — Interactive order → WMS → shop-floor event simulator with queues, retries, Dead-Letter Queue (DLQ) replay, and observability.
3. **FinTech Ledger & Settlement Sandbox** — Double-entry accounting ledger, ACID transactions, idempotent payment flows, and scheduled reconciliation reports.
4. **The Arcade** — A custom-skinned Flappy Bird game built for fun, backed by an AWS global leaderboard (plus optional AI/automation experiment).

## Monorepo Layout

```text
BowspiritTech/
├── apps/
│   ├── web/          # React + Vite + TypeScript frontend
│   └── api/          # Node.js + TypeScript backend services & event workers
├── packages/
│   └── shared/       # Shared TypeScript types, event schemas, and utilities
├── infra/            # AWS CDK (TypeScript) Infrastructure as Code
└── docs/
    ├── ROADMAP.md              # Phased project plan & architecture overview
    └── AWS_GETTING_STARTED.md  # Safe Day-1 AWS account & billing guardrail setup
```

## Documentation

- [Project Roadmap](./docs/ROADMAP.md)
- [AWS Getting Started Checklist](./docs/AWS_GETTING_STARTED.md)
