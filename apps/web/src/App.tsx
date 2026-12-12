import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { AuthModal } from './components/AuthModal';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ArchitecturePage } from './pages/ArchitecturePage';
import { ExperiencePage } from './pages/ExperiencePage';
import { GamingPage } from './pages/GamingPage';
import { HomePage } from './pages/HomePage';
import { LabsPage } from './pages/LabsPage';
import { SkillsPage } from './pages/SkillsPage';
import { SystemsPage } from './pages/SystemsPage';

const isGamingSubdomain =
  typeof window !== 'undefined' && window.location.hostname.startsWith('gaming.');

const ROUTE_TITLES: Record<string, string> = {
  '/': isGamingSubdomain
    ? 'Bowspirit Gaming Hub | BowspiritTech'
    : 'BowspiritTech — Zachary Miller | Senior Software Engineer & Systems Architect',
  '/gaming': 'Bowspirit Gaming Hub (Cabinet Factory & Blackjack) | BowspiritTech',
  '/systems': 'Flagship Systems | BowspiritTech — Zachary Miller',
  '/skills': 'Skills & Domain Matrix | BowspiritTech — Zachary Miller',
  '/experience': 'Experience & Education | BowspiritTech — Zachary Miller',
  '/labs': 'Insider Engineering Lab | BowspiritTech — Zachary Miller',
  '/architecture': 'Under the Hood & AWS Stack | BowspiritTech — Zachary Miller',
};

function RouteMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.title = ROUTE_TITLES[pathname] ?? ROUTE_TITLES['/'];

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) {
      canonical.href = `https://bowspirittech.com${pathname === '/' ? '/' : pathname}`;
    }
  }, [pathname]);
  return null;
}

function AppShell() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalStep, setAuthModalStep] = useState<'email' | 'signup' | 'signin'>('email');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const openAuthModal = (step: 'email' | 'signup' | 'signin' = 'email') => {
    setAuthModalStep(step);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = () => {
    setAuthModalOpen(false);
  };

  return (
    <div className="app-shell">
      <RouteMetadata />
      <Navbar
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenAuth={openAuthModal}
      />
      <main className="app-main">
        <Routes>
          <Route
            path="/"
            element={
              isGamingSubdomain ? (
                <GamingPage onOpenAuth={openAuthModal} />
              ) : (
                <HomePage onOpenAuth={openAuthModal} />
              )
            }
          />
          <Route path="/gaming" element={<GamingPage onOpenAuth={openAuthModal} />} />
          <Route path="/systems" element={<SystemsPage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/experience" element={<ExperiencePage />} />
          <Route path="/labs" element={<LabsPage />} />
          <Route path="/architecture" element={<ArchitecturePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <AuthModal
        open={authModalOpen}
        initialStep={authModalStep}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
