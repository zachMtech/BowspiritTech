export type ProjectCategory =
  | 'All'
  | 'ERP & MES'
  | 'WMS & Logistics'
  | 'B2B / EDI'
  | 'Algorithms & AI';

export interface MetricItem {
  value: string;
  label: string;
  detail: string;
}

export interface FlagshipProject {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<ProjectCategory, 'All'>;
  impactBadge: string;
  summary: string;
  highlights: string[];
  stack: string[];
  visual?: 'nesting' | 'edi' | 'mes';
}

export interface SkillGroup {
  id: string;
  title: string;
  tier: string;
  description: string;
  skills: string[];
}

export interface LabModule {
  id: string;
  phase: string;
  status: 'Live & Expanding' | 'Next Up' | 'Planned' | 'Stretch';
  title: string;
  domain: string;
  description: string;
  flowSteps: string[];
  awsServices: string[];
  engineeringFocus: string[];
}

export const PROFILE = {
  brand: 'BowspiritTech',
  domain: 'bowspirittech.com',
  consultingDomain: 'bowspiritconsulting.com',
  name: 'Zachary Miller',
  heroGreeting: "Hey, I'm Zach Miller.",
  role: 'Senior Software Engineer & Systems Architect',
  heroSubtitle: 'I build manufacturing, warehouse, and SQL-heavy systems—and this is my live AWS portfolio.',
  tagline: 'SQL & Database Specialist · ERP / MES / WMS Architecture · Full-Stack TypeScript & .NET',
  location: 'Apollo Beach / Tampa Bay Area, FL',
  githubUrl: 'https://github.com/zachMtech',
  repoUrl: 'https://github.com/zachMtech/BowspiritTech',
  linkedinUrl: 'https://www.linkedin.com/in/zachmtech/',
  summary:
    'Most of my engineering career has been on-prem across manufacturing floors, distribution warehouses, and SQL Server databases. I built BowspiritTech from scratch on AWS to sharpen my cloud skills, showcase what I can build, and give you something way more fun to explore than a static PDF resume.',
};

export const KEY_METRICS: MetricItem[] = [
  {
    value: 'In-House',
    label: 'Replaced Paid Nesting Software',
    detail: 'Replaced licensed Eurosoft BlueCell with a custom Python 2D optimization engine',
  },
  {
    value: '5 Channels',
    label: 'Automated Drop-Ship & Retail EDI',
    detail:
      "Managed automated drop-ship & retail EDI connections across 5 big-box channels (Home Depot .COM, Special Order & DFC, Lowe's Special Order, Costco .COM) plus API integrations for Wayfair and smaller retailers like RTA Cabinet Store",
  },
  {
    value: 'Atlassian & Git',
    label: 'Fluent in Confluence, Jira & Git',
    detail:
      '551 Jira work items delivered across epics, stories & bug fixes, Confluence technical documentation, and 430+ production Git commits',
  },
];

export const FLAGSHIP_PROJECTS: FlagshipProject[] = [
  {
    id: 'anahuac-mes',
    title: 'AnahuacWMS — Plant MES & Assembly Line Platform',
    subtitle: 'On-Site Mexico Production Facility Rollout',
    category: 'ERP & MES',
    impactBadge: '4-Phase Single-Piece Flow',
    summary:
      'Embedded directly on the manufacturing floor in Anahuac, Mexico to partner with operators and plant leadership, modernizing cabinet assembly tracking from legacy batch workflows into real-time serialized execution.',
    highlights: [
      'Redesigned cabinet completion into a 4-phase single-piece flow pipeline with unique per-unit barcodes ({PO}-000XX), automatic pallet threshold completion, and label generation.',
      'Built an operator-safe rollback flow for assembly completion transactions so bad scans reverse cleanly without leaving inventory out of sync or requiring manual SQL fixes.',
      'Deployed zero-refresh live production KPI dashboards to Raspberry Pi shop-floor kiosks, replacing manual Power Query sheets and eliminating goal-tracking discrepancies.',
      'Refactored legacy shop-floor queries and rebuilt dashboards to use caching and non-blocking reads so reporting never locks core tables or holds up live line scans.',
    ],
    stack: ['C# / .NET 6', 'ASP.NET Core', 'Blazor WebAssembly', 'SQL Server (T-SQL)', 'IIS', 'Raspberry Pi'],
    visual: 'mes',
  },
  {
    id: 'retail-edi',
    title: 'Retail EDI & B2B Supply Chain Hub',
    subtitle: "Home Depot (.COM · SOS · DFC) · Lowe's Special Order · Costco .COM · Wayfair & RTA APIs",
    category: 'B2B / EDI',
    impactBadge: 'Zero Compliance Chargebacks',
    summary:
      'End-to-end ANSI X12 EDI pipelines for major national retailers alongside API-based integration support for Wayfair and smaller retailers like RTA Cabinet Store—engineered for strict vendor compliance, serialized shipping labels, and SLA protection.',
    highlights: [
      "National Retail EDI Programs: Engineered and supported ANSI X12 EDI across Home Depot .COM, Home Depot Special Order (SOS), Home Depot DFC, Lowe's Special Order, and Costco .COM.",
      '850 Purchase Orders: Automated high-volume ingestion, SKU/item cross-referencing, and ERP sales order creation.',
      '856 Advance Shipping Notices (ASN) & 810 Invoices: Automated shipment packing hierarchies, UCC-128 serialized pallet/carton barcode labels, and milestone-verified electronic invoices.',
      'Retailer API & SLA Support: Supported API-based dropship integrations for Wayfair and smaller retailers like RTA Cabinet Store alongside pre-transmission validation filters, inventory syncs, and discrepancy alerts to prevent compliance chargebacks.',
    ],
    stack: ['ANSI X12 EDI', 'UCC-128', 'REST APIs', 'Syteline ERP', 'Celigo', 'SQL Server', 'XML / JSON'],
    visual: 'edi',
  },
  {
    id: 'newwms',
    title: 'NewWMS — Distributed Multi-Site WMS Platform',
    subtitle: 'Full-Stack React + Node.js + Two-Way ERP Sync',
    category: 'WMS & Logistics',
    impactBadge: 'Multi-Facility Real-Time Sync',
    summary:
      'Modular multi-facility Warehouse Management System decoupling an interactive React SPA and Express API from a resilient background ERP replication engine.',
    highlights: [
      'Engineered dynamic multi-bin mobile pick cart routing, grouping order lines to optimize warehouse travel paths and slash fulfillment cycle times.',
      'Built inbound container quarantine, partial receiving, and automated PO variance checking for held and non-inventory receipts.',
      'Integrated Piyovi carrier rating and automated Bill of Lading (BOL) generation, removing manual outbound dispatch delays.',
      'Authored two-way synchronization pipelines with Infor Syteline ERP (v8 & v10 / Mongoose REST) maintaining transactional consistency across facilities.',
    ],
    stack: ['React 18', 'Node.js', 'Express', 'Prisma ORM', 'SQL Server', 'Docker', 'Infor Syteline', 'Piyovi'],
  },
  {
    id: 'board-nesting',
    title: 'BoardNestingAPI — 2D Sheet Optimization Engine',
    subtitle: 'In-House Replacement for Paid Eurosoft BlueCell',
    category: 'Algorithms & AI',
    impactBadge: 'Replaced Paid Software',
    summary:
      'Replaced paid proprietary panel-optimization software (Eurosoft BlueCell) with an unattended in-house Python microservice that computes optimal 2D sheet-material cut layouts on demand.',
    highlights: [
      'Built an in-house replacement for licensed Eurosoft BlueCell using dynamic guillotine strip placement and maximal-rectangles Best Fit Decreasing (BFD) heuristics—eliminating recurring licensing costs while giving full engineering control.',
      'Modeled tool-specific kerf compensation (3.2mm saw blade vs. 0mm CNC router) for real shop-floor accuracy.',
      'Generated live SVG cut-sheet visualizers embedded directly in JSON API responses for operator verification.',
    ],
    stack: ['Python 3.12', 'FastAPI', 'SQL Server', 'Docker', 'Pytest', 'SVG'],
    visual: 'nesting',
  },
  {
    id: 'mcp-tooling',
    title: 'Enterprise MCP Server & AI Developer Tooling',
    subtitle: 'Model Context Protocol (jitbit-jira-mcp)',
    category: 'Algorithms & AI',
    impactBadge: 'AI Workflow Automation',
    summary:
      'Designed internal developer tooling and AI agent integrations bridging operational ticketing systems with engineering workflows.',
    highlights: [
      'Built an enterprise Model Context Protocol (MCP) server bridging Jira engineering backlogs with Jitbit customer support helpdesks.',
      'Enabled automated ticket triage, context synthesis, and cross-system status visibility for engineering and support teams.',
    ],
    stack: ['TypeScript', 'Model Context Protocol (MCP)', 'Node.js', 'Jira API', 'REST APIs'],
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    id: 'databases',
    title: 'Databases & SQL Engineering',
    tier: 'Primary Core',
    description: 'High-concurrency relational design, query plan optimization, and transactional integrity.',
    skills: [
      'Microsoft SQL Server (T-SQL)',
      'Stored Procedures & CTEs',
      'Window Functions',
      'Execution Plan Tuning',
      'Indexing Strategies',
      'Concurrency & Isolation',
      'Flyway Migrations',
      'Prisma ORM',
      'PostgreSQL (RDS)',
      'DynamoDB',
    ],
  },
  {
    id: 'dotnet',
    title: 'C# & .NET Ecosystem',
    tier: 'Secondary Core',
    description: 'Mission-critical manufacturing execution and shop-floor enterprise applications.',
    skills: [
      'C# (.NET Core 6/8)',
      'ASP.NET Core',
      'Blazor WebAssembly',
      'Entity Framework Core',
      'Change Tracker Tuning',
      'LINQ',
      'IIS Deployment',
      'xUnit',
    ],
  },
  {
    id: 'erp',
    title: 'ERP, MES & B2B Supply Chain',
    tier: 'Domain Specialty',
    description: 'Deep hands-on integration across manufacturing floors, ERPs, carriers, and big-box retailers.',
    skills: [
      'Infor Syteline (v8 & v10)',
      'NetSuite ERP',
      'ANSI X12 EDI (850/856/810)',
      'UCC-128 Barcoding',
      'Wayfair API Integrations',
      'Celigo',
      'Piyovi Carrier Rating',
      'Packsize Automation',
    ],
  },
  {
    id: 'web-python',
    title: 'Full-Stack Web, Python & AI',
    tier: 'Daily Driver',
    description: 'End-to-end TypeScript applications, optimization microservices, and AI agent tooling.',
    skills: [
      'TypeScript',
      'Node.js (v20/22)',
      'React 18 / 19',
      'Vite',
      'Express.js',
      'Material-UI (MUI)',
      'Python 3.12 (FastAPI)',
      'Model Context Protocol (MCP)',
      'PowerShell & Bash',
    ],
  },
  {
    id: 'cloud',
    title: 'Cloud, AWS & Architecture',
    tier: 'Active Build-Out',
    description: 'Building BowspiritTech as a live Infrastructure-as-Code AWS showcase.',
    skills: [
      'Event-Driven Architecture',
      'Distributed Systems',
      'AWS CDK (TypeScript)',
      'S3 & CloudFront',
      'Lambda & API Gateway',
      'EventBridge & SQS / DLQ',
      'Docker',
      'Git & GitHub Actions (OIDC)',
      'Jira & Confluence (Atlassian)',
      'Cloudflare DNS',
    ],
  },
];

export const LAB_MODULES: LabModule[] = [
  {
    id: 'erp-pipeline',
    phase: 'Phase 2',
    status: 'Live & Expanding',
    title: 'Manufacturing & ERP Event-Driven Pipeline',
    domain: 'ERP / WMS Architecture',
    description:
      'Interactive simulator modeling decoupled ERP → WMS → Shop-Floor event choreography. Submit synthetic sales orders, inject transient faults or poison messages, and inspect live retries and Dead-Letter Queue (DLQ) replay.',
    flowSteps: ['ERP Order API', 'EventBridge Bus', 'SQS Worker Queue', 'WMS / MES Projection', 'DLQ Replay'],
    awsServices: ['API Gateway', 'Lambda (TS)', 'EventBridge', 'SQS + DLQ', 'DynamoDB', 'CloudWatch'],
    engineeringFocus: ['Outbox Pattern', 'Idempotent Consumers', 'Correlation IDs', 'Poison-Pill Recovery'],
  },
  {
    id: 'transactional-ledger',
    phase: 'Phase 3',
    status: 'Planned',
    title: 'Transactional Ledger & Idempotent Order Processing',
    domain: 'Distributed Systems & Relational Data',
    description:
      'An append-only audit ledger and multi-step order/billing workflow (Reserve → Confirm → Settle → Reverse) built to demonstrate strict relational ACID guarantees, idempotency keys, concurrency safety, and scheduled reconciliation.',
    flowSteps: ['Idempotent API', 'SQS FIFO', 'RDS Postgres (ACID)', 'Immutable Audit Log', 'S3 Reconciliation'],
    awsServices: ['VPC Subnets', 'RDS PostgreSQL', 'SQS FIFO', 'Secrets Manager', 'EventBridge Scheduler', 'S3'],
    engineeringFocus: ['ACID Transactions', 'Row-Level Locking', 'Network Retry Safety', 'Audit Trail'],
  },
  {
    id: 'ai-ops-lab',
    phase: 'Phase 4',
    status: 'Planned',
    title: 'AI-Assisted Architecture & Operations Lab',
    domain: 'Serverless AI & Tooling',
    description:
      'An interactive architecture Q&A and operational assistant grounded on the live BowspiritTech repository and AWS telemetry—exploring retrieval, strict guardrails, and structured tool calling on serverless infrastructure.',
    flowSteps: ['Cognito JWT API', 'Lambda Orchestrator', 'Amazon Bedrock', 'Grounded Context', 'CloudWatch Trace'],
    awsServices: ['Amazon Bedrock', 'Lambda (TS)', 'API Gateway', 'S3', 'CloudWatch'],
    engineeringFocus: ['Grounded Retrieval', 'Prompt Guardrails', 'Cost Controls', 'Structured Outputs'],
  },
];

export const EXPERIENCE = [
  {
    company: 'Ideal Cabinetry',
    location: 'Bartow, FL / Anahuac, Mexico / Remote',
    role: 'Senior Software Engineer & Lead WMS Architect',
    period: '2022 – 2026',
    bullets: [
      'Directed software architecture, SQL Server database engineering, and systems integration for multi-facility cabinetry manufacturing, assembly execution, and warehouse distribution across Florida and Mexico.',
      'Replaced paid proprietary board-optimization software (Eurosoft BlueCell) with an in-house Python 2D cut-layout microservice.',
      'Embedded on-site on the shop floor in Mexico to lead live MES rollouts, resolve barcode/label hardware bottlenecks, and align assembly lines with real-time ERP/WMS inventory.',
      "Managed mission-critical ANSI X12 EDI pipelines for Home Depot (.COM, Special Order, DFC), Lowe's Special Order, and Costco .COM, plus API-based integrations for Wayfair and other smaller retailers like RTA Cabinet Store.",
      'Delivered 551 Jira work items (14 Epics, 132 Stories, 209 Tasks, 154 Bug fixes) and authored 430+ production commits alongside internal MCP/AI tooling.',
    ],
  },
];

export const EDUCATION = {
  school: 'University of Mississippi (Ole Miss)',
  location: 'Oxford, MS',
  program: 'Studies in Computer Science (B.S. Program)',
  period: '2018 – 2022',
  focus: [
    'Relational Database Systems',
    'Advanced SQL & Database Architecture',
    'Data Structures & Algorithms',
    'Object-Oriented Software Design',
    'Systems Architecture',
    'Operating Systems',
  ],
};
