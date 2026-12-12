import { lazy, Suspense, useMemo } from 'react';
import type { GamingSession } from '@bowspirit/gaming-web';
import { useAuth } from '../auth/AuthContext';

const LazyGamingHub = lazy(() =>
  import('@bowspirit/gaming-web').then((m) => ({ default: m.GamingHub })),
);

import type { FeedbackCategory } from '../components/FeedbackModal';

interface GamingPageProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
  onOpenFeedback: (category?: FeedbackCategory) => void;
}

const GAME_API_URL = (import.meta.env.VITE_GAME_API_URL || '').replace(/\/+$/, '');

export function GamingPage({ onOpenAuth, onOpenFeedback }: GamingPageProps) {
  const { user, getIdToken } = useAuth();

  const session: GamingSession = useMemo(
    () => ({
      user: user ? { email: user.email, name: user.name } : null,
      apiBaseUrl: GAME_API_URL,
      getIdToken,
      onOpenAuth,
      onOpenFeedback: (cat) => onOpenFeedback((cat as FeedbackCategory) || 'cabinet_factory'),
    }),
    [user, getIdToken, onOpenAuth, onOpenFeedback],
  );

  return (
    <Suspense
      fallback={
        <section className="section">
          <div className="container">
            <div className="card mono" style={{ color: 'var(--text-muted)' }}>
              Loading Bowspirit Gaming Hub…
            </div>
          </div>
        </section>
      }
    >
      <LazyGamingHub session={session} />
    </Suspense>
  );
}
