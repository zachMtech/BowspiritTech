import { Suspense, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Coins,
  Crown,
  Disc,
  Factory,
  Gamepad2,
  Lock,
  Sparkles,
} from 'lucide-react';
import { UnifiedLeaderboard } from './components/UnifiedLeaderboard.js';
import { GAME_REGISTRY, type GameRegistryEntry } from './registry.js';
import type { GamingSession } from './types.js';
import './styles/gaming.css';

interface GamingHubProps {
  session: GamingSession;
  /** Optional initial game ID; omit to start on the dedicated Gaming Lobby home */
  defaultGameId?: string | null;
  /** Optional controlled game selection (synced with router query params by host app) */
  selectedGameId?: string | null;
  onGameChange?: (gameId: string | null) => void;
}

function readInitialGameFromUrl(fallback: string | null): string | null {
  if (typeof window === 'undefined') return fallback;
  const param = new URLSearchParams(window.location.search).get('game');
  if (param && GAME_REGISTRY.some((g) => g.id === param)) return param;
  return fallback;
}

function gameIcon(id: string, size = 16) {
  if (id === 'factory') return <Factory size={size} />;
  if (id === 'roulette') return <Disc size={size} />;
  if (id === 'baccarat') return <Crown size={size} />;
  return <Sparkles size={size} />;
}

function statusBadgeClass(tone: GameRegistryEntry['statusTone']): string {
  if (tone === 'green') return 'badge-green';
  if (tone === 'amber') return 'badge-amber';
  if (tone === 'violet') return 'factory-badge-violet';
  return 'badge-cyan';
}

export function GamingHub({
  session,
  defaultGameId = null,
  selectedGameId,
  onGameChange,
}: GamingHubProps) {
  const isControlled = selectedGameId !== undefined;
  const [internalId, setInternalId] = useState<string | null>(() =>
    readInitialGameFromUrl(defaultGameId),
  );
  const activeId = isControlled ? selectedGameId : internalId;
  const [leaderboardKey, setLeaderboardKey] = useState(0);
  const [walletSummary, setWalletSummary] = useState<{
    balance: number;
    peakBalance: number;
    outOfCredits: boolean;
  } | null>(null);

  const apiUrl = session.apiBaseUrl.replace(/\/+$/, '');

  const loadWalletSummary = useCallback(async () => {
    if (!session.user || !apiUrl) {
      setWalletSummary(null);
      return;
    }
    try {
      const token = await session.getIdToken();
      if (!token) return;
      const res = await fetch(`${apiUrl}/blackjack/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        balance?: number;
        peakBalance?: number;
        outOfCredits?: boolean;
      };
      if (typeof data.balance === 'number') {
        setWalletSummary({
          balance: data.balance,
          peakBalance: data.peakBalance ?? data.balance,
          outOfCredits: Boolean(data.outOfCredits),
        });
      }
    } catch {
      // Non-fatal lobby summary fetch
    }
  }, [session, apiUrl]);

  useEffect(() => {
    void loadWalletSummary();
  }, [loadWalletSummary, leaderboardKey]);

  const selectGame = useCallback(
    (nextId: string | null) => {
      if (onGameChange) {
        onGameChange(nextId);
        return;
      }
      setInternalId(nextId);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (nextId) {
          url.searchParams.set('game', nextId);
        } else {
          url.searchParams.delete('game');
        }
        window.history.replaceState({}, '', url.toString());
      }
    },
    [onGameChange],
  );

  const handleWalletChanged = useCallback(() => {
    setLeaderboardKey((k) => k + 1);
  }, []);

  const activeEntry = activeId ? GAME_REGISTRY.find((g) => g.id === activeId) ?? null : null;
  const ActiveComponent = activeEntry?.component ?? null;

  return (
    <section className="section" style={{ paddingTop: 38 }}>
      <div className="container">
        {!activeEntry ? (
          /* ================= DEDICATED GAMING LOBBY HOME ================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <span className="eyebrow mono">
                <Gamepad2 size={15} />
                Bowspirit Gaming Platform · Shared AWS DynamoDB Ledger
              </span>
              <h1 className="section-title" style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.55rem)' }}>
                Choose Your Game · One Shared Bankroll
              </h1>
              <p className="section-subtitle">
                Every game runs server-side on ARM64 AWS Lambda sharing one persisted{' '}
                <strong>DynamoDB credit balance</strong>. Earn working capital in the Cabinet Factory, spin the
                European Roulette wheel, deal high-roller Baccarat, or play 3:2 Blackjack—and bust to zero knowing the
                10-minute EventBridge cron refills you to 1,000 credits.
              </p>
            </div>

            {/* Shared Bankroll Banner */}
            <div className="lobby-bankroll-bar">
              {session.user ? (
                <>
                  <div className="factory-kpis mono">
                    <div className="factory-kpi">
                      <span className="factory-kpi-label">SIGNED IN AS</span>
                      <strong>{session.user.name}</strong>
                    </div>
                    <div className="factory-kpi">
                      <span className="factory-kpi-label">SHARED CREDITS</span>
                      <strong
                        style={{
                          color: 'var(--amber)',
                          fontSize: '1.25rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Coins size={17} />
                        {walletSummary ? walletSummary.balance.toLocaleString() : '…'}
                      </strong>
                    </div>
                    <div className="factory-kpi">
                      <span className="factory-kpi-label">ALL-TIME PEAK</span>
                      <strong style={{ color: 'var(--accent)' }}>
                        {walletSummary ? `${walletSummary.peakBalance.toLocaleString()} cr` : '…'}
                      </strong>
                    </div>
                  </div>
                  <span className="badge badge-green mono">
                    <Clock size={12} />
                    {walletSummary?.outOfCredits ? '10m Refill Queued' : 'Live DynamoDB Sync'}
                  </span>
                </>
              ) : (
                <>
                  <div>
                    <strong style={{ fontSize: '0.98rem' }}>Start with 1,000 Free Bowspirit Credits</strong>
                    <p className="card-summary" style={{ margin: '2px 0 0', fontSize: '0.84rem' }}>
                      Sign in once to unlock all 4 games on one shared AWS bankroll, or try a free guest hand of
                      Blackjack right now.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => session.onOpenAuth('email')}
                    >
                      <Lock size={14} />
                      Sign In / Create Account
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => selectGame('blackjack')}
                    >
                      Try Free Blackjack
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* 4-Game Selection Grid */}
            <div className="lobby-games-grid">
              {GAME_REGISTRY.map((game) => (
                <article
                  key={game.id}
                  className="card lobby-game-card"
                  style={{ borderTop: `3px solid ${game.accentHex}` }}
                >
                  <div className="card-top">
                    <span className="badge badge-cyan mono" style={{ gap: 6 }}>
                      {gameIcon(game.id, 13)}
                      {game.category}
                    </span>
                    <span className={`badge mono ${statusBadgeClass(game.statusTone)}`}>
                      {game.statusBadge}
                    </span>
                  </div>

                  <div>
                    <h2 style={{ margin: '4px 0 6px', fontSize: '1.22rem' }}>{game.name}</h2>
                    <p className="card-summary" style={{ fontSize: '0.86rem', margin: 0 }}>
                      {game.tagline}
                    </p>
                  </div>

                  <ul className="lobby-highlights mono">
                    {game.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>

                  <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => selectGame(game.id)}
                    >
                      Play {game.name}
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Unified Leaderboard Front & Center on Lobby Home */}
            <UnifiedLeaderboard apiBaseUrl={session.apiBaseUrl} refreshKey={leaderboardKey} />
          </div>
        ) : (
          /* ================= ACTIVE GAME VIEW ================= */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="lobby-switcher-bar">
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '7px 12px', fontSize: '0.8rem' }}
                onClick={() => selectGame(null)}
              >
                <ArrowLeft size={14} />
                Game Lobby
              </button>

              <div className="filter-bar" role="tablist" aria-label="Switch active game" style={{ margin: 0 }}>
                {GAME_REGISTRY.map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    role="tab"
                    aria-selected={activeEntry.id === game.id}
                    className={`filter-pill mono ${activeEntry.id === game.id ? 'active' : ''}`}
                    onClick={() => selectGame(game.id)}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {gameIcon(game.id, 13)}
                      {game.shortName}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <Suspense
              fallback={
                <div className="card mono" style={{ color: 'var(--text-muted)' }}>
                  Loading {activeEntry.name}…
                </div>
              }
            >
              {ActiveComponent && (
                <ActiveComponent
                  session={session}
                  onSelectGame={selectGame}
                  onWalletChanged={handleWalletChanged}
                  hideLeaderboard
                />
              )}
            </Suspense>

            <div style={{ marginTop: 6 }}>
              <UnifiedLeaderboard apiBaseUrl={session.apiBaseUrl} refreshKey={leaderboardKey} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
