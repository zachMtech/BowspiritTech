import { Cloud, Database, GitBranch, Globe, Lock, ShieldCheck } from 'lucide-react';
import { PROFILE } from '../data/profile';

const ARCH_LAYERS = [
  {
    step: '01 · DNS & ROUTING',
    icon: Globe,
    title: 'Cloudflare DNS + 301 Redirect',
    description:
      'bowspirittech.com resolves via Cloudflare DNS-only CNAME flattening to CloudFront, while bowspiritconsulting.com 301-redirects cleanly to the primary domain.',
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
      'Private personal bio & ADRs never exist in GitHub or the React bundle—they live in an encrypted Private S3 bucket served only after API Gateway validates a Cognito JWT, with Post-Confirmation Lambda → SNS signup alerts.',
  },
  {
    step: '04 · SERVERLESS GAME BACKEND',
    icon: Database,
    title: 'HTTP API (JWT) + DynamoDB + 10m Cron',
    description:
      'Bowspirit Blackjack runs server-side on ARM64 Lambda + DynamoDB conditional updates behind a Cognito JWT Authorizer, with an EventBridge 10-minute cron refilling 0-credit accounts via a sparse GSI.',
  },
  {
    step: '05 · SECURITY & COST GUARDRAILS',
    icon: ShieldCheck,
    title: 'Throttling, Strict CORS & AWS Budgets',
    description:
      'API Gateway stage rate throttling (10 req/s, burst 20), exact-origin CORS allowlists, least-privilege IAM grants, 30-day CloudWatch log retention, and a $25/mo AWS Budget alert cap.',
  },
  {
    step: '06 · KEYLESS CI/CD & IAC',
    icon: GitBranch,
    title: 'AWS CDK (TS) + GitHub Actions OIDC',
    description:
      'Every AWS resource is defined in TypeScript inside /infra. Pushes to main assume a short-lived IAM role pinned to immutable GitHub repo IDs via OIDC—zero static AWS keys stored anywhere.',
  },
];

export function ArchitectureBlueprint() {
  return (
    <section id="architecture" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow mono">
            <Cloud size={15} />
            Under the Hood
          </span>
          <h2 className="section-title">How {PROFILE.domain} Is Engineered &amp; Hardened</h2>
          <p className="section-subtitle">
            Built in a single TypeScript monorepo with Infrastructure as Code, edge security headers, API throttling,
            keyless OIDC deployments, and strict cost guardrails from day one.
          </p>
        </div>

        <div className="arch-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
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
