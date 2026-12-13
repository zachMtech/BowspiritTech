import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Bug, CheckCircle2, Lock, Send, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  buildFeedbackDetails,
  detectFeedbackArea,
  FEEDBACK_AREAS,
  formatPageContext,
  type BugSeverity,
  type FeedbackArea,
} from '../lib/feedbackContext';

export type FeedbackCategory = 'bug' | 'cabinet_factory' | 'blackjack' | 'feature' | 'contact';

interface FeedbackModalProps {
  open: boolean;
  defaultCategory?: FeedbackCategory;
  onClose: () => void;
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

const API_BASE = (import.meta.env.VITE_GAME_API_URL || '').replace(/\/+$/, '');

const CATEGORIES: { value: FeedbackCategory; label: string }[] = [
  { value: 'bug', label: 'Bug Report' },
  { value: 'feature', label: 'Feature / Improvement Idea' },
  { value: 'contact', label: 'General Feedback / Message' },
  { value: 'cabinet_factory', label: 'Cabinet Factory (Beta)' },
  { value: 'blackjack', label: 'Blackjack' },
];

const SEVERITIES: BugSeverity[] = ['Low', 'Medium', 'High'];

function isBugCategory(category: FeedbackCategory): boolean {
  return category === 'bug' || category === 'cabinet_factory' || category === 'blackjack';
}

export function FeedbackModal({
  open,
  defaultCategory = 'bug',
  onClose,
  onOpenAuth,
}: FeedbackModalProps) {
  const { user, getIdToken } = useAuth();
  const { pathname, search } = useLocation();
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'bowspirittech.com';

  const [category, setCategory] = useState<FeedbackCategory>(defaultCategory);
  const [area, setArea] = useState<FeedbackArea>(() => detectFeedbackArea(hostname, pathname, search));
  const [severity, setSeverity] = useState<BugSeverity>('Medium');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCategory(defaultCategory);
      setArea(detectFeedbackArea(hostname, pathname, search));
      setSeverity('Medium');
      setIncludeDiagnostics(true);
      setError(null);
      setSubmittedMsg(null);
    }
  }, [open, defaultCategory, hostname, pathname, search]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const viewportLabel =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown';
  const currentTheme =
    typeof document !== 'undefined'
      ? document.documentElement.getAttribute('data-theme') || 'dark'
      : 'dark';
  const currentRouteLabel = `${pathname}${search}`;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !API_BASE) {
      setError('Please sign in first to submit a report.');
      return;
    }

    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Session expired — please sign in again.');
        return;
      }

      const formattedPage = formatPageContext(hostname, pathname, search, area);
      const formattedDetails = buildFeedbackDetails({
        details,
        includeSeverity: isBugCategory(category),
        severity,
        includeDiagnostics,
        diagnostics: {
          viewport: viewportLabel,
          theme: currentTheme,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        },
      });

      const res = await fetch(`${API_BASE}/feedback`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          category,
          title,
          details: formattedDetails,
          page: formattedPage,
        }),
      });

      const payload = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(payload.error || 'Could not submit your report.');
        return;
      }

      setSubmittedMsg(payload.message || 'Report received — thanks!');
      setTitle('');
      setDetails('');
    } catch {
      setError('Network error submitting report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close"
          aria-label="Close bug report dialog"
          disabled={submitting}
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <div className="auth-card" style={{ gap: 14 }}>
          <div className="auth-card-header">
            <span className="badge badge-cyan mono" style={{ width: 'fit-content' }}>
              <Bug size={12} />
              Report a Bug / Send Feedback
            </span>
            <h3 id="feedback-modal-title">Spot something broken or have an idea?</h3>
            <p className="card-summary" style={{ fontSize: '0.85rem', margin: 0 }}>
              Report a glitch, broken link, layout issue, or feature idea anywhere on BowspiritTech. Submissions save
              to DynamoDB and send an instant SNS email alert to Zach.
            </p>
          </div>

          {!user ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="auth-banner auth-banner-info">
                <Lock size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Sign in with a verified email to submit a report — keeps bots out and lets Zach follow up directly
                  with you.
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onClose();
                  onOpenAuth('email');
                }}
              >
                <Lock size={14} />
                Sign In / Create Account
              </button>
            </div>
          ) : submittedMsg ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="auth-banner auth-banner-success" role="status">
                <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{submittedMsg}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSubmittedMsg(null)}
                >
                  Send Another
                </button>
                <button type="button" className="btn btn-primary" onClick={onClose}>
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
              {error && (
                <div className="auth-banner auth-banner-error" role="alert">
                  <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{error}</span>
                </div>
              )}

              <div className="email-chip mono" style={{ fontSize: '0.76rem' }}>
                <span>
                  From: <strong>{user.name}</strong> ({user.email})
                </span>
                <span style={{ color: 'var(--text-subtle)' }}>{currentRouteLabel}</span>
              </div>

              <div className="form-row-2">
                <label className="field">
                  <span>Type</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                    className="feedback-select"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Where on the site?</span>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value as FeedbackArea)}
                    className="feedback-select"
                  >
                    {FEEDBACK_AREAS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {isBugCategory(category) && (
                <div className="field">
                  <span>Impact / Severity</span>
                  <div className="severity-pills" role="radiogroup" aria-label="Bug severity">
                    {SEVERITIES.map((level) => (
                      <button
                        key={level}
                        type="button"
                        role="radio"
                        aria-checked={severity === level}
                        className={`severity-pill mono ${severity === level ? 'is-active' : ''} severity-${level.toLowerCase()}`}
                        onClick={() => setSeverity(level)}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="field">
                <span>Short Summary</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Button overlaps on mobile, broken link, or unexpected error"
                />
              </label>

              <label className="field">
                <span>Details / Steps to Reproduce</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={1800}
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="What happened, what you expected, and any steps to reproduce..."
                  className="feedback-textarea"
                />
              </label>

              <label className="feedback-context-toggle">
                <input
                  type="checkbox"
                  checked={includeDiagnostics}
                  onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                />
                <span>
                  Attach basic browser &amp; screen size context{' '}
                  <span className="mono" style={{ color: 'var(--text-subtle)' }}>
                    ({viewportLabel} · {currentTheme})
                  </span>
                </span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submitting}
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <Send size={14} />
                  {submitting ? 'Sending…' : 'Submit Report'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
