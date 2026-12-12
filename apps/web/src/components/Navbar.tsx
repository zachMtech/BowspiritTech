import { Github, Lock, Moon, Sun, Unlock } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { PROFILE } from '../data/profile';

interface NavbarProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

export function Navbar({ theme, onToggleTheme, onOpenAuth }: NavbarProps) {
  const { user } = useAuth();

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
          <span>{PROFILE.brand}</span>
          <span className="brand-tag mono">v0.2</span>
        </Link>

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

        <div className="nav-actions">
          {user ? (
            <Link
              to="/labs"
              className="nav-auth-pill mono unlocked"
              title={`Signed in as ${user.email}`}
            >
              <Unlock size={13} />
              <span>Unlocked</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('email')}
              className="nav-auth-pill mono"
              title="Sign in or create an account to unlock the Insider Lab"
            >
              <Lock size={13} />
              <span>Sign In</span>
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
    </header>
  );
}
