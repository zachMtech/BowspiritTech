import { useEffect, useState } from 'react';
import { Bug } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { AuthModal } from './components/AuthModal';
import { FeedbackModal, type FeedbackCategory } from './components/FeedbackModal';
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
  const { user } = useAuth();
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalStep, setAuthModalStep] = useState<'email' | 'signup' | 'signin'>('email');
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState<FeedbackCategory>('bug');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const openAuthModal = (step: 'email' | 'signup' | 'signin' = 'email') => {
    setAuthModalStep(step);
    setAuthModalOpen(true);
  };

  const openFeedbackModal = (category: FeedbackCategory = 'bug') => {
    setFeedbackCategory(category);
    setFeedbackOpen(true);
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
        onOpenFeedback={() => openFeedbackModal('bug')}
      />
      <main className="app-main">
        <Routes>
          <Route
            path="/"
            element={
              isGamingSubdomain ? (
                <GamingPage onOpenAuth={openAuthModal} onOpenFeedback={openFeedbackModal} />
              ) : (
                <HomePage onOpenAuth={openAuthModal} onOpenFeedback={openFeedbackModal} />
              )
            }
          />
          <Route
            path="/gaming"
            element={<GamingPage onOpenAuth={openAuthModal} onOpenFeedback={openFeedbackModal} />}
          />
          <Route path="/systems" element={<SystemsPage />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/experience" element={<ExperiencePage />} />
          <Route path="/labs" element={<LabsPage />} />
          <Route path="/architecture" element={<ArchitecturePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer onOpenAuth={openAuthModal} onOpenFeedback={() => openFeedbackModal('bug')} />
      <AuthModal
        open={authModalOpen}
        initialStep={authModalStep}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
      {user && !feedbackOpen && (
        <button
          type="button"
          className="floating-bug-btn mono"
          onClick={() => openFeedbackModal('bug')}
          title="Report a bug or send feedback"
          aria-label="Report a bug or send feedback"
        >
          <Bug size={15} />
          <span className="floating-bug-label">Report Bug</span>
        </button>
      )}
      <FeedbackModal
        open={feedbackOpen}
        defaultCategory={feedbackCategory}
        onClose={() => setFeedbackOpen(false)}
        onOpenAuth={openAuthModal}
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
