import { Bug, Lock } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { PROFILE } from '../data/profile';
import { usePrivateContent } from '../hooks/usePrivateContent';

interface FooterProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
  onOpenFeedback: () => void;
}

export function Footer({ onOpenAuth, onOpenFeedback }: FooterProps) {
  const year = new Date().getFullYear();
  const { user } = useAuth();
  const { data: privateContent } = usePrivateContent();
  const privateEmail = privateContent?.contact?.email;

  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <img
            src="/bowspirit-emblem.png"
            alt=""
            width={24}
            height={24}
            className="brand-emblem"
            style={{ width: 24, height: 24, borderRadius: 6 }}
          />
          <span>
            <strong style={{ color: 'var(--text)' }}>{PROFILE.brand}</strong> · {PROFILE.name} © {year}
          </span>
        </div>
        <div className="footer-links mono">
          {user && privateEmail ? (
            <a href={`mailto:${privateEmail}`}>{privateEmail}</a>
          ) : (
            <button type="button" className="link-btn mono" onClick={() => onOpenAuth('email')}>
              <Lock size={12} />
              Direct Email
            </button>
          )}
          {user && (
            <button type="button" className="link-btn mono" onClick={onOpenFeedback}>
              <Bug size={12} />
              Report Bug / Feedback
            </button>
          )}
          <a href={PROFILE.githubUrl} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={PROFILE.linkedinUrl} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
          <a href={PROFILE.repoUrl} target="_blank" rel="noreferrer">
            Source Repo
          </a>
        </div>
      </div>
    </footer>
  );
}
