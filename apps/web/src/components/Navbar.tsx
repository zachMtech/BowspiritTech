import { ArrowLeft, Bug, Github, Lock, Moon, Sun, Unlock } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { PROFILE } from '../data/profile';

interface NavbarProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
  onOpenFeedback: () => void;
}

const isGamingSubdomain =
  typeof window !== 'undefined' && window.location.hostname.startsWith('gaming.');

const GAMING_NAV_ITEMS = [
  { id: null, label: 'Game Lobby', mobileLabel: 'Lobby', to: '/' },
  { id: 'factory', label: 'Cabinet Factory', mobileLabel: 'Factory', to: '/?game=factory' },
  { id: 'blackjack', label: 'Blackjack', mobileLabel: 'Blackjack', to: '/?game=blackjack' },
  { id: 'roulette', label: 'Roulette', mobileLabel: 'Roulette', to: '/?game=roulette' },
  { id: 'baccarat', label: 'Baccarat', mobileLabel: 'Baccarat', to: '/?game=baccarat' },
];

export function Navbar({ theme, onToggleTheme, onOpenAuth, onOpenFeedback }: NavbarProps) {
  const { user } = useAuth();
  const { search } = useLocation();
  const activeGame = new URLSearchParams(search).get('game');

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <img
            src="/bowspirit-emblem.png"
            alt="Bowspirit Technologies emblem"
            className="brand-emblem"
            width={34}
            height={34}
          />
          <span>{isGamingSubdomain ? 'Bowspirit Gaming' : PROFILE.brand}</span>
          <span className="brand-tag mono">{isGamingSubdomain ? 'arcade' : 'v0.2'}</span>
        </Link>

        {isGamingSubdomain ? (
          <nav className="nav-links" aria-label="Gaming navigation">
            {GAMING_NAV_ITEMS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className={activeGame === item.id ? 'nav-active' : undefined}
              >
                {item.label}
              </Link>
            ))}
            <a
              href={`https://${PROFILE.domain}/`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--accent)' }}
            >
              <ArrowLeft size={13} />
              Portfolio
            </a>
          </nav>
        ) : (
          <nav className="nav-links" aria-label="Primary">
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
              Overview
            </NavLink>
            <NavLink to="/gaming" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
              Gaming
            </NavLink>
            <NavLink to="/systems" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
              Flagship Systems
            </NavLink>
            <NavLink to="/skills" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
              Skills
            </NavLink>
            <NavLink to="/experience" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
              Experience
            </NavLink>
            <NavLink to="/labs" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
              Dive Deeper
            </NavLink>
            <NavLink to="/architecture" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
              AWS Stack
            </NavLink>
          </nav>
        )}

        <div className="nav-actions">
          {user ? (
            isGamingSubdomain ? (
              <a
                href={`https://${PROFILE.domain}/labs`}
                className="nav-auth-pill mono unlocked"
                title={`Signed in as ${user.email}`}
              >
                <Unlock size={13} />
                <span>{user.name.split(' ')[0]}</span>
              </a>
            ) : (
              <Link
                to="/labs"
                className="nav-auth-pill mono unlocked"
                title={`Signed in as ${user.email}`}
              >
                <Unlock size={13} />
                <span>Unlocked</span>
              </Link>
            )
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('email')}
              className="nav-auth-pill mono"
              title="Sign in or create an account to save credits and unlock the Insider Lab"
            >
              <Lock size={13} />
              <span>Sign In</span>
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={onOpenFeedback}
              className="icon-btn icon-btn-bug"
              title="Report a bug or send feedback"
              aria-label="Report a bug or send feedback"
            >
              <Bug size={17} />
            </button>
          )}
          <a
            href={PROFILE.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="icon-btn"
            title="View BowspiritTech monorepo on GitHub"
            aria-label="View BowspiritTech monorepo on GitHub"
          >
            <Github size={18} />
          </a>
          <button
            type="button"
            onClick={onToggleTheme}
            className="icon-btn"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation bar */}
      {isGamingSubdomain ? (
        <nav className="mobile-nav mono" aria-label="Mobile gaming navigation">
          {GAMING_NAV_ITEMS.map((item) => (
            <Link
              key={item.mobileLabel}
              to={item.to}
              className={activeGame === item.id ? 'nav-active' : undefined}
            >
              {item.mobileLabel}
            </Link>
          ))}
          <a href={`https://${PROFILE.domain}/`} style={{ color: 'var(--accent)' }}>
            ← Portfolio
          </a>
        </nav>
      ) : (
        <nav className="mobile-nav mono" aria-label="Mobile navigation">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
            Overview
          </NavLink>
          <NavLink to="/gaming" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
            Gaming
          </NavLink>
          <NavLink to="/systems" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
            Systems
          </NavLink>
          <NavLink to="/skills" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
            Skills
          </NavLink>
          <NavLink to="/experience" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
            Experience
          </NavLink>
          <NavLink to="/labs" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
            Dive Deeper
          </NavLink>
          <NavLink to="/architecture" className={({ isActive }) => (isActive ? 'nav-active' : undefined)}>
            AWS
          </NavLink>
        </nav>
      )}
    </header>
  );
}
