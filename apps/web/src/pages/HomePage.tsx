import { lazy, Suspense, useMemo } from 'react';
import { ArrowRight, Briefcase, Cloud, Compass, Database, Factory, Layers, Lock, Sparkles, Unlock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { GamingSession } from '@bowspirit/gaming-web';
import { useAuth } from '../auth/AuthContext';
import { AboutMeSection } from '../components/AboutMeSection';
import { Hero } from '../components/Hero';

const LazyBlackjackTable = lazy(() =>
  import('@bowspirit/gaming-web/blackjack').then((m) => ({ default: m.BlackjackTable })),
);

const GAME_API_URL = (import.meta.env.VITE_GAME_API_URL || '').replace(/\/+$/, '');

import type { FeedbackCategory } from '../components/FeedbackModal';

interface HomePageProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
  onOpenFeedback: (category?: FeedbackCategory) => void;
}

export function HomePage({ onOpenAuth, onOpenFeedback }: HomePageProps) {
  const { user, getIdToken } = useAuth();

  const gamingSession: GamingSession = useMemo(
    () => ({
      user: user ? { email: user.email, name: user.name } : null,
      apiBaseUrl: GAME_API_URL,
      getIdToken,
      onOpenAuth,
      onOpenFeedback: (cat) => onOpenFeedback((cat as FeedbackCategory) || 'blackjack'),
    }),
    [user, getIdToken, onOpenAuth, onOpenFeedback],
  );

  return (
    <>
      <Hero onOpenAuth={onOpenAuth} />
      <Suspense fallback={null}>
        <LazyBlackjackTable session={gamingSession} standaloneSection />
      </Suspense>
      <AboutMeSection onOpenAuth={onOpenAuth} />

      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container">
          <div className="section-header">
            <span className="eyebrow mono">
              <Compass size={15} />
              Navigate the Platform
            </span>
            <h2 className="section-title">Choose Where to Go Next</h2>
            <p className="section-subtitle">
              Skip the endless scroll — jump directly into production systems, technical skills, career experience, the
              gated engineering lab, or the live AWS infrastructure powering this site.
            </p>
          </div>

          <div className="hub-grid">
            <Link to="/gaming" className="card hub-card hub-card-featured">
              <div className="card-top">
                <span className="badge badge-green mono">
                  <Factory size={12} />
                  Shared AWS Credits
                </span>
                <Sparkles size={17} color="var(--green)" />
              </div>
              <h3>Gaming Lobby: Factory, Blackjack, Roulette &amp; Baccarat</h3>
              <p className="card-summary">
                Four live AWS serverless games sharing one DynamoDB bankroll and unified leaderboard—run your Cabinet
                Factory, spin the European Roulette wheel, deal Baccarat, or hit the Blackjack table.
              </p>
              <span className="hub-link mono" style={{ color: 'var(--green)' }}>
                Open Gaming Hub <ArrowRight size={14} />
              </span>
            </Link>

            <Link to="/systems" className="card hub-card">
              <div className="card-top">
                <span className="badge badge-cyan mono">
                  <Layers size={12} />
                  Production Work
                </span>
                <ArrowRight size={17} color="var(--text-subtle)" />
              </div>
              <h3>Flagship Systems</h3>
              <p className="card-summary">
                Multi-facility MES/WMS platforms, automated drop-ship retail EDI across 5 big-box channels, Wayfair API
                support, and our in-house Eurosoft BlueCell replacement.
              </p>
              <span className="hub-link mono">
                Explore Systems <ArrowRight size={14} />
              </span>
            </Link>

            <Link to="/labs" className="card hub-card hub-card-featured">
              <div className="card-top">
                <span className={`badge mono ${user ? 'badge-green' : 'badge-amber'}`}>
                  {user ? <Unlock size={12} /> : <Lock size={12} />}
                  {user ? 'Unlocked · Member Lab' : 'Email-Verified · Insider Lab'}
                </span>
                <Sparkles size={17} color="var(--amber)" />
              </div>
              <h3>Dive Deeper: Engineering Lab &amp; ADRs</h3>
              <p className="card-summary">
                Step behind the curtain: test the live 2D sheet-nesting simulator, dispatch orders through the ERP
                EventBridge/SQS/DLQ sandbox, read 4 Architecture Decision Records, and view the Interviewer Kit.
              </p>
              <span className="hub-link mono" style={{ color: user ? 'var(--green)' : 'var(--amber)' }}>
                {user ? 'Enter Insider Lab' : 'Dive Deeper'} <ArrowRight size={14} />
              </span>
            </Link>

            <Link to="/skills" className="card hub-card">
              <div className="card-top">
                <span className="badge badge-cyan mono">
                  <Database size={12} />
                  Technical Depth
                </span>
                <ArrowRight size={17} color="var(--text-subtle)" />
              </div>
              <h3>Skills &amp; Domain Matrix</h3>
              <p className="card-summary">
                SQL Server performance tuning, C#/.NET, TypeScript/React/Node.js, Python, ERP/WMS/EDI protocols,
                Atlassian/Git workflows, and AWS cloud infrastructure.
              </p>
              <span className="hub-link mono">
                View Skills Matrix <ArrowRight size={14} />
              </span>
            </Link>

            <Link to="/experience" className="card hub-card">
              <div className="card-top">
                <span className="badge badge-cyan mono">
                  <Briefcase size={12} />
                  Background
                </span>
                <ArrowRight size={17} color="var(--text-subtle)" />
              </div>
              <h3>Experience &amp; Education</h3>
              <p className="card-summary">
                Career timeline across US and Mexico manufacturing &amp; warehouse facilities, plus Computer Science
                foundations at the University of Mississippi (Ole Miss).
              </p>
              <span className="hub-link mono">
                View Experience <ArrowRight size={14} />
              </span>
            </Link>

            <Link to="/architecture" className="card hub-card">
              <div className="card-top">
                <span className="badge badge-cyan mono">
                  <Cloud size={12} />
                  Live AWS Stack
                </span>
                <ArrowRight size={17} color="var(--text-subtle)" />
              </div>
              <h3>Under the Hood &amp; AWS Roadmap</h3>
              <p className="card-summary">
                See how bowspirittech.com runs on AWS CDK (TypeScript), CloudFront OAC, Cognito + Lambda + SNS, and
                keyless GitHub Actions OIDC—plus what&apos;s being built next.
              </p>
              <span className="hub-link mono">
                Inspect Architecture <ArrowRight size={14} />
              </span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
