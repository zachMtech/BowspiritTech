import { ArrowRight, Github, Linkedin, Lock, Mail, MapPin, Sparkles, Unlock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { PROFILE } from '../data/profile';
import { usePrivateContent } from '../hooks/usePrivateContent';

interface HeroProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

export function Hero({ onOpenAuth }: HeroProps) {
  const { user } = useAuth();
  const { data: privateContent } = usePrivateContent();
  const privateEmail = privateContent?.contact?.email;

  return (
    <section id="top" className="hero" style={{ paddingBottom: 32 }}>
      <div className="container">
        <div className="hero-layout">
          <div>
            <div className="status-pill mono">
              <span className="status-dot" />
              <span>Open to new engineering roles · Tampa Bay &amp; Remote</span>
            </div>

            <h1>{PROFILE.heroGreeting}</h1>
            <p className="hero-role">{PROFILE.heroSubtitle}</p>
            <p className="hero-summary">{PROFILE.summary}</p>

            <div className="hero-meta">
              <span>
                <MapPin size={15} />
                {PROFILE.location}
              </span>
              {user && privateEmail ? (
                <a href={`mailto:${privateEmail}`}>
                  <Mail size={15} />
                  {privateEmail}
                </a>
              ) : (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => onOpenAuth('email')}
                  style={{ fontSize: 'inherit', color: 'var(--text-muted)' }}
                >
                  <Lock size={14} />
                  Sign in for direct email
                </button>
              )}
              <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
                <Github size={15} />
                github.com/zachMtech
              </a>
              <a href={PROFILE.linkedinUrl} target="_blank" rel="noreferrer">
                <Linkedin size={15} />
                LinkedIn
              </a>
            </div>

            <div className="hero-actions">
              <a href="#blackjack" className="btn btn-primary">
                <Sparkles size={15} />
                Play a Free Hand
              </a>
              <Link to="/labs" className={user ? 'btn btn-unlocked' : 'btn btn-secondary'}>
                {user ? <Unlock size={15} /> : <ArrowRight size={15} />}
                {user ? 'Open Insider Lab' : 'Dive Deeper'}
              </Link>
              <Link to="/systems" className="btn btn-secondary">
                Flagship Systems
              </Link>
            </div>
          </div>

          <aside className="terminal-card" aria-label="Bowspirit Technologies brand and platform telemetry">
            <div className="terminal-bar mono">
              <div className="terminal-dots">
                <span />
                <span />
                <span />
              </div>
              <span>bowspirittech.com :: system.info</span>
            </div>
            <div className="brand-banner">
              <img
                src="/bowspirit-logo.jpg"
                alt="Bowspirit Technologies"
                width={2000}
                height={1125}
              />
            </div>
            <div className="terminal-body mono">
              <div className="terminal-row">
                <span className="terminal-key">primary_domain</span>
                <span className="terminal-val accent">{PROFILE.domain}</span>
              </div>
              <div className="terminal-row">
                <span className="terminal-key">core_specialty</span>
                <span className="terminal-val">MES · WMS · Retail EDI · SQL Server</span>
              </div>
              <div className="terminal-row">
                <span className="terminal-key">active_stack</span>
                <span className="terminal-val">TypeScript · React · Node · C#/.NET</span>
              </div>
              <div className="terminal-row">
                <span className="terminal-key">aws_live</span>
                <span className="terminal-val green">CDK · CloudFront · Cognito · DynamoDB</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
