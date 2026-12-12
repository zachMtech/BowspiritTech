import { lazy, Suspense, useMemo } from 'react';
import type { GamingSession } from '@bowspirit/gaming-web';
import { useAuth } from '../auth/AuthContext';

const LazyGamingHub = lazy(() =>
  import('@bowspirit/gaming-web').then((m) => ({ default: m.GamingHub })),
);

interface GamingPageProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

const GAME_API_URL = (import.meta.env.VITE_GAME_API_URL || '').replace(/\/+$/, '');

export function GamingPage({ onOpenAuth }: GamingPageProps) {
  const { user, getIdToken } = useAuth();

  const session: GamingSession = useMemo(
    () => ({
      user: user ? { email: user.email, name: user.name } : null,
      apiBaseUrl: GAME_API_URL,
      getIdToken,
      onOpenAuth,
    }),
    [user, getIdToken, onOpenAuth],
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
