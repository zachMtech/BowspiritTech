import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Bug, CheckCircle2, Lock, Send, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export type FeedbackCategory = 'bug' | 'cabinet_factory' | 'blackjack' | 'feature' | 'contact';

interface FeedbackModalProps {
  open: boolean;
  defaultCategory?: FeedbackCategory;
  onClose: () => void;
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

const API_BASE = (import.meta.env.VITE_GAME_API_URL || '').replace(/\/+$/, '');

const CATEGORIES: { value: FeedbackCategory; label: string }[] = [
  { value: 'cabinet_factory', label: 'Cabinet Factory Beta' },
  { value: 'bug', label: 'General Bug Report' },
  { value: 'blackjack', label: 'Blackjack' },
  { value: 'feature', label: 'Feature Idea' },
  { value: 'contact', label: 'Direct Message for Zach' },
];

export function FeedbackModal({
  open,
  defaultCategory = 'bug',
  onClose,
  onOpenAuth,
}: FeedbackModalProps) {
  const { user, getIdToken } = useAuth();
  const { pathname } = useLocation();

  const [category, setCategory] = useState<FeedbackCategory>(defaultCategory);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCategory(defaultCategory);
      setError(null);
      setSubmittedMsg(null);
    }
  }, [open, defaultCategory]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !API_BASE) {
      setError('Please sign in first to submit feedback.');
      return;
    }

    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Session expired — please sign in again.');
        return;
      }

      const res = await fetch(`${API_BASE}/feedback`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          category,
          title,
          details,
          page: pathname,
        }),
      });

      const payload = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(payload.error || 'Could not submit your report.');
        return;
      }

      setSubmittedMsg(payload.message || 'Feedback received — thanks!');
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
          aria-label="Close feedback dialog"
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
            <h3 id="feedback-modal-title">Spot something weird or have an idea?</h3>
            <p className="card-summary" style={{ fontSize: '0.85rem', margin: 0 }}>
              Reports save to DynamoDB and send an instant SNS email alert straight to Zach so bugs and game balance
              ideas get fixed fast.
            </p>
          </div>

          {!user ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="auth-banner auth-banner-info">
                <Lock size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Sign in with a verified email to submit a report — keeps bots out and lets Zach reply directly to
                  you.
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
                <span style={{ color: 'var(--text-subtle)' }}>{pathname}</span>
              </div>

              <label className="field">
                <span>Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text)',
                    fontSize: '0.9rem',
                    fontFamily: 'inherit',
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Short Summary</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Vietnamese Plywood button disabled on mobile"
                />
              </label>

              <label className="field">
                <span>Details / Steps to Reproduce</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={4}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="What happened, what you expected, or what feature you'd like to see..."
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text)',
                    fontSize: '0.9rem',
                    fontFamily: 'inherit',
                    resize: 'vertical',
                  }}
                />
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
