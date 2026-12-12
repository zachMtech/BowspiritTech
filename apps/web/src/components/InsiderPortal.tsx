import { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  LogOut,
  ShieldCheck,
  Unlock,
  Workflow,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { usePrivateContent } from '../hooks/usePrivateContent';
import { ErpEventSimulator } from './ErpEventSimulator';
import { NestingSimulator } from './NestingSimulator';

type PortalTab = 'adrs' | 'sandbox' | 'interviewer';

interface InsiderPortalProps {
  /** When true, renders blurred skeleton placeholders behind the frosted auth overlay */
  previewBlurred?: boolean;
}

function AdrSkeletonList() {
  return (
    <div className="adr-list">
      {[0, 1, 2, 3].map((i) => (
        <article key={i} className="card" style={{ gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="skeleton-bar" style={{ width: 64, height: 22, borderRadius: 999 }} />
            <div className="skeleton-bar" style={{ width: '58%', height: 18 }} />
          </div>
          {i === 0 && (
            <>
              <div className="skeleton-bar" style={{ width: '92%', height: 13 }} />
              <div className="skeleton-bar" style={{ width: '84%', height: 13 }} />
              <div className="skeleton-bar" style={{ width: '70%', height: 13 }} />
            </>
          )}
        </article>
      ))}
    </div>
  );
}

export function InsiderPortal({ previewBlurred = false }: InsiderPortalProps) {
  const { user, mode, loading: authLoading, signOut } = useAuth();
  const { data, loading: contentLoading, error } = usePrivateContent();
  const [activeTab, setActiveTab] = useState<PortalTab>('adrs');
  const [openAdr, setOpenAdr] = useState<string>('');

  useEffect(() => {
    if (data?.adrs?.length && !openAdr) {
      setOpenAdr(data.adrs[0].id);
    }
  }, [data, openAdr]);

  const showContent = Boolean(user) || previewBlurred;
  const adrs = data?.adrs ?? [];
  const roleFitTracks = data?.roleFitTracks ?? [];
  const whiteboardTopics = data?.whiteboardTopics ?? [];

  return (
    <section id="insider" className="section" style={{ paddingTop: 48 }}>
      <div className="container">
        <div className="section-header">
          <span className="eyebrow mono">
            {user ? <Unlock size={15} /> : <Lock size={15} />}
            {user ? 'Authenticated Member Area' : 'Server-Gated Engineering Lab'}
          </span>
          <h1 className="section-title" style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.5rem)' }}>
            Insider Deep-Dives &amp; Interactive Lab
          </h1>
          <p className="section-subtitle">
            Architecture Decision Records (ADRs) fetched live from Private S3 via Cognito JWT, interactive 2D
            sheet-nesting and ERP event-driven sandboxes, and the tailored interviewer briefing kit.
          </p>
        </div>

        {authLoading ? (
          <div className="card mono" style={{ color: 'var(--text-muted)' }}>
            Checking authentication session…
          </div>
        ) : showContent ? (
          <div className="unlocked-shell">
            {user && (
              <div className="member-bar">
                <div className="member-identity">
                  <span className="badge badge-green mono">
                    <CheckCircle2 size={13} />
                    Verified Visitor
                  </span>
                  <div>
                    <strong>{user.name}</strong>
                    <span className="mono" style={{ color: 'var(--text-muted)', marginLeft: 8, fontSize: '0.84rem' }}>
                      {user.email}
                      {user.company ? ` · ${user.company}` : ''}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="badge badge-cyan mono">
                    <ShieldCheck size={12} />
                    {mode === 'cognito' ? 'Private S3 · Cognito JWT' : 'Local Preview Session'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="btn btn-secondary"
                    style={{ padding: '7px 12px', fontSize: '0.82rem' }}
                  >
                    <LogOut size={14} />
                    Sign Out
                  </button>
                </div>
              </div>
            )}

            {error && user && (
              <div className="auth-banner auth-banner-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            <div className="filter-bar" role="tablist" aria-label="Insider portal sections">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'adrs'}
                className={`filter-pill mono ${activeTab === 'adrs' ? 'active' : ''}`}
                onClick={() => setActiveTab('adrs')}
              >
                <BookOpen size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Architecture Deep-Dives &amp; 2D Nesting
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'sandbox'}
                className={`filter-pill mono ${activeTab === 'sandbox' ? 'active' : ''}`}
                onClick={() => setActiveTab('sandbox')}
              >
                <Workflow size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                ERP Event &amp; DLQ Sandbox
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'interviewer'}
                className={`filter-pill mono ${activeTab === 'interviewer' ? 'active' : ''}`}
                onClick={() => setActiveTab('interviewer')}
              >
                <Briefcase size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Interviewer Kit
              </button>
            </div>

            {activeTab === 'adrs' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <NestingSimulator />

                {previewBlurred || contentLoading || adrs.length === 0 ? (
                  <AdrSkeletonList />
                ) : (
                  <div className="adr-list">
                    {adrs.map((adr) => {
                      const expanded = openAdr === adr.id;
                      return (
                        <article key={adr.id} className="card" style={{ gap: 12 }}>
                          <button
                            type="button"
                            className="adr-toggle"
                            onClick={() => setOpenAdr(expanded ? '' : adr.id)}
                            aria-expanded={expanded}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', textAlign: 'left' }}>
                              <span className="badge badge-amber mono">{adr.code}</span>
                              <strong style={{ fontSize: '1.04rem', color: 'var(--text)' }}>{adr.title}</strong>
                              <span className="tag mono">{adr.domain}</span>
                            </div>
                            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                          </button>

                          {expanded && (
                            <div className="adr-body">
                              <div>
                                <div className="adr-label mono">THE PROBLEM</div>
                                <p className="card-summary">{adr.problem}</p>
                              </div>
                              <div>
                                <div className="adr-label mono">DESIGN DECISION</div>
                                <p className="card-summary">{adr.designDecision}</p>
                              </div>
                              <div>
                                <div className="adr-label mono">KEY INVARIANTS</div>
                                <ul className="bullet-list">
                                  {adr.invariants.map((inv) => (
                                    <li key={inv}>{inv}</li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <div className="adr-label mono">OUTCOME</div>
                                <p className="card-summary" style={{ color: 'var(--green)' }}>
                                  {adr.outcome}
                                </p>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'sandbox' && <ErpEventSimulator />}

            {activeTab === 'interviewer' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {contentLoading || roleFitTracks.length === 0 ? (
                  <AdrSkeletonList />
                ) : (
                  <>
                    <div className="labs-grid">
                      {roleFitTracks.map((track) => (
                        <article key={track.title} className="card">
                          <span className="badge badge-cyan mono" style={{ alignSelf: 'flex-start' }}>
                            {track.fit}
                          </span>
                          <h3>{track.title}</h3>
                          <ul className="bullet-list">
                            {track.talkingPoints.map((pt) => (
                              <li key={pt}>{pt}</li>
                            ))}
                          </ul>
                        </article>
                      ))}
                    </div>

                    <div className="card">
                      <div className="card-top">
                        <h3>Favorite System-Design Whiteboard Topics</h3>
                        {data?.contact?.email && (
                          <a
                            href={`mailto:${data.contact.email}`}
                            className="btn btn-primary"
                            style={{ padding: '8px 14px' }}
                          >
                            Email Zach Directly
                          </a>
                        )}
                      </div>
                      <ul className="bullet-list">
                        {whiteboardTopics.map((topic) => (
                          <li key={topic}>{topic}</li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
