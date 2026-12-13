import { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Crown,
  Disc,
  Factory,
  Gamepad2,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  STARTING_CREDITS,
  type GameEarningsSource,
  type LeaderboardEntry,
  type UnifiedLeaderboardResponse,
} from '@bowspirit/shared/gaming';
import '../styles/gaming.css';

interface UnifiedLeaderboardProps {
  apiBaseUrl: string;
  /** Increment to trigger a live leaderboard refresh after a game settles */
  refreshKey?: number;
  /** Compact sidebar presentation (used when embedded on the Home page Blackjack sidebar) */
  compact?: boolean;
}

function sourceIcon(gameId: string) {
  if (gameId === 'factory') return <Factory size={13} color="#38bdf8" />;
  if (gameId === 'blackjack') return <Sparkles size={13} color="#f59e0b" />;
  if (gameId === 'roulette') return <Disc size={13} color="#fb7185" />;
  if (gameId === 'baccarat') return <Crown size={13} color="#c4b5fd" />;
  if (gameId === 'refills') return <Clock size={13} color="#34d399" />;
  return <Gamepad2 size={13} color="#34d399" />;
}

function sourceAccent(gameId: string): string {
  if (gameId === 'factory') return '#38bdf8';
  if (gameId === 'blackjack') return '#f59e0b';
  if (gameId === 'roulette') return '#fb7185';
  if (gameId === 'baccarat') return '#a78bfa';
  if (gameId === 'refills') return '#34d399';
  return '#34d399';
}

export function UnifiedLeaderboard({
  apiBaseUrl,
  refreshKey = 0,
  compact = false,
}: UnifiedLeaderboardProps) {
  const apiUrl = apiBaseUrl.replace(/\/+$/, '');
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!apiUrl) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/gaming/leaderboard`);
      if (!res.ok) return;
      const payload = (await res.json()) as UnifiedLeaderboardResponse;
      if (Array.isArray(payload.leaders)) {
        setLeaders(payload.leaders);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <div className="card" style={{ gap: 12 }}>
      <div className="card-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="badge badge-amber mono">
            <Trophy size={12} />
            Bowspirit Unified Leaderboard
          </span>
          {!compact && (
            <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-subtle)' }}>
              Click any player to inspect earnings by game
            </span>
          )}
        </div>
        <button
          type="button"
          className="link-btn mono"
          onClick={() => void load()}
          disabled={loading}
          style={{ fontSize: '0.74rem' }}
          title="Refresh unified leaderboard from DynamoDB"
        >
          <RefreshCw size={12} />
          {loading ? 'Syncing…' : 'Refresh'}
        </button>
      </div>

      {leaders.length === 0 ? (
        <p className="card-summary" style={{ fontSize: '0.84rem' }}>
          No saved bankrolls yet — play Blackjack or open your Cabinet Factory to claim #1!
        </p>
      ) : (
        <div className="lb-list">
          {leaders.map((entry, idx) => {
            const isOpen = expandedIdx === idx;
            const sources: GameEarningsSource[] = [...(entry.sources ?? [])].sort(
              (a, b) => b.netCredits - a.netCredits,
            );
            const maxAbs = Math.max(1, ...sources.map((s) => Math.abs(s.netCredits)));

            return (
              <div key={`${entry.displayName}-${idx}`} className={`lb-item ${isOpen ? 'is-open' : ''}`}>
                <button
                  type="button"
                  className="lb-row-btn mono"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedIdx(isOpen ? null : idx)}
                >
                  <div className="lb-player-meta">
                    <span
                      className="lb-rank"
                      style={{ color: idx === 0 ? 'var(--amber)' : idx === 1 ? '#cbd5e1' : 'var(--text-subtle)' }}
                    >
                      #{idx + 1}
                    </span>
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: '0.86rem', color: 'var(--text)', fontWeight: 700 }}>
                        {entry.displayName}
                      </div>
                      {!compact && sources.length > 0 && (
                        <div className="lb-source-pills">
                          {sources.map((s) => (
                            <span key={s.gameId} className="lb-mini-pill">
                              {s.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="lb-balance">
                      <Coins size={13} color="var(--amber)" />
                      {entry.balance.toLocaleString()}
                    </span>
                    {isOpen ? (
                      <ChevronUp size={15} color="var(--text-subtle)" />
                    ) : (
                      <ChevronDown size={15} color="var(--text-subtle)" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="lb-drawer">
                    <div className="lb-drawer-header mono">
                      <span>WHERE THEY MADE THEIR CREDITS</span>
                      <span>Peak: {entry.peakBalance.toLocaleString()} cr</span>
                    </div>

                    {sources.length === 0 ? (
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-subtle)' }}>
                        Starting grant (+{STARTING_CREDITS.toLocaleString()} cr) — no settled games recorded yet.
                      </div>
                    ) : (
                      <div className="lb-sources-stack">
                        <div className="lb-source-row">
                          <div className="lb-source-top mono">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Coins size={13} color="var(--amber)" />
                              <strong style={{ color: 'var(--text)' }}>Starting Grant</strong>
                              <span style={{ color: 'var(--text-subtle)' }}>· New account credits</span>
                            </span>
                            <strong style={{ color: 'var(--green)' }}>
                              +{STARTING_CREDITS.toLocaleString()} cr
                            </strong>
                          </div>
                        </div>
                        {sources.map((src) => {
                          const widthPct = Math.max(8, Math.round((Math.abs(src.netCredits) / maxAbs) * 100));
                          const isPositive = src.netCredits >= 0;
                          return (
                            <div key={src.gameId} className="lb-source-row">
                              <div className="lb-source-top mono">
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                  {sourceIcon(src.gameId)}
                                  <strong style={{ color: 'var(--text)' }}>{src.label}</strong>
                                  <span style={{ color: 'var(--text-subtle)' }}>· {src.detail}</span>
                                </span>
                                <strong style={{ color: isPositive ? 'var(--green)' : '#fb7185' }}>
                                  {isPositive ? '+' : ''}
                                  {src.netCredits.toLocaleString()} cr
                                </strong>
                              </div>
                              <div className="lb-source-bar-track">
                                <div
                                  className="lb-source-bar-fill"
                                  style={{
                                    width: `${widthPct}%`,
                                    background: isPositive ? sourceAccent(src.gameId) : '#f43f5e',
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
