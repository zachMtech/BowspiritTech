import {
  Activity,
  CheckCircle2,
  Cloud,
  Database,
  Gamepad2,
  GitBranch,
  Globe,
  Layers,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { PROFILE } from '../data/profile';

const ARCH_LAYERS = [
  {
    step: '01 · DNS & ROUTING',
    icon: Globe,
    title: 'Cloudflare DNS + Subdomain & 301 Redirect',
    description:
      'bowspirittech.com and gaming.bowspirittech.com resolve via Cloudflare DNS-only CNAMEs to CloudFront (with wildcard *.bowspirittech.com ACM TLS), while bowspiritconsulting.com 301-redirects to the primary domain.',
  },
  {
    step: '02 · EDGE & SECURITY HEADERS',
    icon: Cloud,
    title: 'CloudFront OAC + ACM TLS + HSTS',
    description:
      'Private S3 bucket (all public access blocked) behind CloudFront Origin Access Control, free ACM TLS in us-east-1, and AWS Security Headers (HSTS, X-Frame-Options, nosniff, Referrer-Policy).',
  },
  {
    step: '03 · TRUE SERVER-GATED CONTENT',
    icon: Lock,
    title: 'Cognito JWT + Private S3 + SNS Alerts',
    description:
      'Direct contact email, personal bio & ADRs never exist in GitHub or the React bundle—they live in a versioned, AES-256 Private S3 bucket served only after API Gateway validates a Cognito JWT, alongside Cognito-gated Bug Reports (POST /feedback → DynamoDB + SNS).',
  },
  {
    step: '04 · SHARED GAMING LEDGER',
    icon: Database,
    title: 'HTTP API (JWT) + DynamoDB + 10m Cron',
    description:
      'Blackjack, Cabinet Factory, European Roulette, and Punto Banco Baccarat all run server-side on ARM64 Node.js 22 Lambdas sharing one DynamoDB wallet & unified leaderboard, with an EventBridge 10m refill cron via sparse GSI.',
  },
  {
    step: '05 · ISOLATED GAMING MONOREPO',
    icon: Gamepad2,
    title: 'Decoupled apps/gaming + Lazy Registry',
    description:
      'All game engines, DynamoDB wallet services, and UI modules live under apps/gaming/* with shared TypeScript contracts in packages/shared. A config-driven React.lazy() registry splits each game into its own Vite chunk.',
  },
  {
    step: '06 · SECURITY & COST GUARDRAILS',
    icon: ShieldCheck,
    title: 'Throttling, Strict CORS & AWS Budgets',
    description:
      'API Gateway stage rate throttling (10 req/s, burst 20), exact-origin CORS allowlists (no wildcard *), least-privilege IAM grants, 30-day CloudWatch log retention, and a $25/mo AWS Budget alert cap.',
  },
  {
    step: '07 · AUTOMATED TESTING (VITEST)',
    icon: CheckCircle2,
    title: 'Engine Logic, Geometry & CDK Assertions',
    description:
      'Vitest verifies pure Blackjack rules, Cabinet Factory supply-chain/payroll/market transitions, 2D sheet-nesting kerf invariants, and synthesized AWS CDK templates (private S3, JWT routes, throttling, CORS) on every push.',
  },
  {
    step: '08 · OBSERVABILITY & ALERTING',
    icon: Activity,
    title: 'CloudWatch Dashboard + 6 M-of-N Alarms',
    description:
      'Dedicated BowspiritObservabilityStack provisions an operational CloudWatch dashboard (KPIs, P99 tail latency, Logs Insights) and 6 Free-Tier M-of-N NOT_BREACHING alarms routing to a dedicated SNS ops topic.',
  },
  {
    step: '09 · KEYLESS CI/CD & IAC',
    icon: GitBranch,
    title: 'AWS CDK (TS) + GitHub Actions OIDC',
    description:
      'Every AWS resource is defined in TypeScript inside /infra. Pushes to main run type-checks and Vitest before assuming a short-lived IAM role pinned to immutable GitHub repo IDs via OIDC—zero static AWS keys stored anywhere.',
  },
];

export function ArchitectureBlueprint() {
  return (
    <section id="architecture" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow mono">
            <Layers size={15} />
            Under the Hood · Live AWS Stack
          </span>
          <h2 className="section-title">How {PROFILE.domain} Is Engineered &amp; Hardened</h2>
          <p className="section-subtitle">
            Built in a modular TypeScript monorepo with AWS CDK Infrastructure as Code, automated Vitest + CDK
            security assertions, edge security headers, API throttling, keyless OIDC deployments, and strict cost
            guardrails from day one.
          </p>
        </div>

        <div className="arch-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))' }}>
          {ARCH_LAYERS.map((layer) => {
            const Icon = layer.icon;
            return (
              <div key={layer.step} className="arch-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="arch-step mono">{layer.step}</span>
                  <Icon size={18} color="var(--accent)" />
                </div>
                <h3 className="arch-title">{layer.title}</h3>
                <p className="arch-desc">{layer.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
