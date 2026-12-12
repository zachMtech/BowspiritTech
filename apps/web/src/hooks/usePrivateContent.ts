import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { PrivateInsiderContent } from '../data/insider';

const API_BASE = (import.meta.env.VITE_GAME_API_URL || '').replace(/\/+$/, '');

let memoryCache: { email: string; content: PrivateInsiderContent } | null = null;

export function usePrivateContent() {
  const { user, getIdToken } = useAuth();
  const [data, setData] = useState<PrivateInsiderContent | null>(() =>
    user && memoryCache?.email === user.email ? memoryCache.content : null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      memoryCache = null;
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    if (memoryCache?.email === user.email) {
      setData(memoryCache.content);
      return;
    }

    if (!API_BASE) {
      setError('Private content API is not configured in this environment.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          if (!cancelled) setError('Session expired — please sign in again.');
          return;
        }

        const res = await fetch(`${API_BASE}/insider/content`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          const msg = res.status === 401 ? 'Unauthorized — please sign in again.' : 'Unable to load private content.';
          if (!cancelled) setError(msg);
          return;
        }

        const payload = (await res.json()) as PrivateInsiderContent;
        memoryCache = { email: user.email, content: payload };
        if (!cancelled) setData(payload);
      } catch {
        if (!cancelled) setError('Could not reach the private AWS content endpoint.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, getIdToken]);

  return { data, loading, error };
}
