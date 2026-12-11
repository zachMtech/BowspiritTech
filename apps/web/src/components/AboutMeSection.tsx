import { Gamepad2, Home, Lock, MapPin, ShieldCheck, Trophy, Unlock, User } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { usePrivateContent } from '../hooks/usePrivateContent';

interface AboutMeSectionProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

const CARD_ICONS = [MapPin, Home, Gamepad2, Trophy];

function SkeletonAboutGrid() {
  return (
    <div className="card" style={{ gap: 20 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="skeleton-bar" style={{ width: '88%', height: 16 }} />
        <div className="skeleton-bar" style={{ width: '72%', height: 16 }} />
      </div>
      <div className="about-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="about-mini-card">
            <div className="skeleton-bar" style={{ width: '42%', height: 11 }} />
            <div className="skeleton-bar" style={{ width: '76%', height: 16, marginTop: 4 }} />
            <div className="skeleton-bar" style={{ width: '94%', height: 12, marginTop: 4 }} />
            <div className="skeleton-bar" style={{ width: '80%', height: 12 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AboutMeSection({ onOpenAuth }: AboutMeSectionProps) {
  const { user, loading: authLoading } = useAuth();
  const { data, loading: contentLoading, error } = usePrivateContent();
  const isLocked = !authLoading && !user;
  const about = data?.aboutMe;

  return (
    <section id="about" className="section" style={{ paddingTop: 12, paddingBottom: 48 }}>
      <div className="container">
        <div className="section-header" style={{ marginBottom: 24 }}>
          <span className="eyebrow mono">
            <User size={15} />
            Beyond the Terminal
          </span>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <h2 className="section-title">The Human Behind the Architecture</h2>
            <span className={`badge mono ${user ? 'badge-green' : 'badge-amber'}`}>
              {user ? <Unlock size={12} /> : <Lock size={12} />}
              {user ? 'Private S3 · Cognito JWT Verified' : 'Server-Gated · Sign In to Read'}
            </span>
          </div>
        </div>

        <div className={`about-gated-wrap ${isLocked ? 'is-locked' : ''}`}>
          <div
            className={isLocked ? 'about-content-blurred' : undefined}
            aria-hidden={isLocked || undefined}
          >
            {isLocked || contentLoading || !about ? (
              <>
                {error && user && (
                  <div className="auth-banner auth-banner-error" role="alert" style={{ marginBottom: 14 }}>
                    <span>{error}</span>
                  </div>
                )}
                <SkeletonAboutGrid />
              </>
            ) : (
              <div className="card" style={{ gap: 20 }}>
                <p className="card-summary" style={{ fontSize: '1rem', color: 'var(--text)', maxWidth: 820 }}>
                  {about.intro}
                </p>

                <div className="about-grid">
                  {about.cards.map((item, index) => {
                    const Icon = CARD_ICONS[index % CARD_ICONS.length];
                    return (
                      <div key={item.title} className="about-mini-card">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 600 }}>
                            {item.label.toUpperCase()}
                          </span>
                          <Icon size={16} color="var(--amber)" />
                        </div>
                        <h3 style={{ margin: '2px 0 4px', fontSize: '1rem' }}>{item.title}</h3>
                        <p className="card-summary" style={{ fontSize: '0.86rem' }}>
                          {item.detail}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {isLocked && (
            <div className="about-lock-overlay">
              <div className="about-lock-pill">
                <span className="badge badge-cyan mono">
                  <ShieldCheck size={12} />
                  True Server-Gated · Private S3 + Cognito JWT
                </span>
                <h3>Want to meet the human behind the code?</h3>
                <p className="card-summary" style={{ margin: 0, maxWidth: 430 }}>
                  This content isn&apos;t in the frontend bundle or GitHub—it&apos;s fetched live from a private S3
                  bucket only after AWS verifies your Cognito JWT.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onOpenAuth('email')}
                >
                  <Lock size={15} />
                  Sign In / Verify Email to Unlock
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
