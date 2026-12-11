import { PROFILE } from '../data/profile';

export function Footer() {
  const year = new Date().getFullYear();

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
          <a href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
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
