import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Coins,
  Disc,
  Lock,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  RouletteBet,
  RouletteBetType,
  RouletteColor,
  RouletteProfileResponse,
  RouletteSpinResponse,
} from '@bowspirit/shared/gaming';
import type { GameModuleProps } from '../../types.js';
import '../../styles/gaming.css';

const CHIP_VALUES = [25, 50, 100, 250];

const EUROPEAN_WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const RED_SET = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

function pocketColor(n: number): RouletteColor {
  if (n === 0) return 'green';
  return RED_SET.has(n) ? 'red' : 'black';
}

function pocketFill(color: RouletteColor): string {
  if (color === 'green') return '#059669';
  if (color === 'red') return '#dc2626';
  return '#1e293b';
}

function betKey(bet: { type: RouletteBetType; number?: number }): string {
  return bet.type === 'straight' ? `straight:${bet.number}` : bet.type;
}

function RouletteWheelSvg({
  rotationDeg,
  winningNumber,
  spinning,
}: {
  rotationDeg: number;
  winningNumber: number | null;
  spinning: boolean;
}) {
  const cx = 130;
  const cy = 130;
  const outerR = 118;
  const innerR = 72;
  const sliceAngle = 360 / EUROPEAN_WHEEL.length;

  const wedges = useMemo(() => {
    return EUROPEAN_WHEEL.map((num, idx) => {
      const startDeg = idx * sliceAngle - 90 - sliceAngle / 2;
      const endDeg = startDeg + sliceAngle;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const midRad = (((startDeg + endDeg) / 2) * Math.PI) / 180;

      const x1 = cx + outerR * Math.cos(startRad);
      const y1 = cy + outerR * Math.sin(startRad);
      const x2 = cx + outerR * Math.cos(endRad);
      const y2 = cy + outerR * Math.sin(endRad);
      const x3 = cx + innerR * Math.cos(endRad);
      const y3 = cy + innerR * Math.sin(endRad);
      const x4 = cx + innerR * Math.cos(startRad);
      const y4 = cy + innerR * Math.sin(startRad);

      const d = `M ${x1} ${y1} A ${outerR} ${outerR} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${innerR} ${innerR} 0 0 0 ${x4} ${y4} Z`;
      const tx = cx + (outerR - 18) * Math.cos(midRad);
      const ty = cy + (outerR - 18) * Math.sin(midRad);
      const color = pocketColor(num);

      return { num, d, tx, ty, rot: idx * sliceAngle, color };
    });
  }, [sliceAngle]);

  const winColor = winningNumber !== null ? pocketColor(winningNumber) : null;

  return (
    <div className="rl-wheel-wrap">
      <div className="rl-pointer" aria-hidden="true" />
      <svg viewBox="0 0 260 260" className="rl-wheel-svg" role="img" aria-label="European Roulette Wheel">
        <circle cx={cx} cy={cy} r={124} fill="#0f172a" stroke="#f59e0b" strokeWidth={4} />
        <g
          style={{
            transform: `rotate(${rotationDeg}deg)`,
            transformOrigin: `${cx}px ${cy}px`,
            transition: 'transform 2.4s cubic-bezier(0.12, 0.86, 0.2, 1)',
          }}
        >
          {wedges.map((w) => (
            <g key={w.num}>
              <path d={w.d} fill={pocketFill(w.color)} stroke="#0f172a" strokeWidth={0.9} />
              <text
                x={w.tx}
                y={w.ty}
                fill="#f8fafc"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                textAnchor="middle"
                dominantBaseline="central"
                transform={`rotate(${w.rot} ${w.tx} ${w.ty})`}
              >
                {w.num}
              </text>
            </g>
          ))}
          <circle cx={cx} cy={cy} r={innerR} fill="#0b1324" stroke="#f59e0b" strokeWidth={2.5} />
        </g>
        <circle cx={cx} cy={cy} r={46} fill="#091020" stroke="rgba(148,163,184,0.35)" strokeWidth={1.5} />
        <text
          x={cx}
          y={cy - 4}
          fill={
            spinning
              ? '#94a3b8'
              : winColor === 'red'
                ? '#fda4af'
                : winColor === 'green'
                  ? '#34d399'
                  : '#f8fafc'
          }
          fontSize={winningNumber !== null && !spinning ? '28' : '14'}
          fontWeight="800"
          fontFamily="JetBrains Mono, monospace"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {spinning ? 'SPIN' : winningNumber !== null ? winningNumber : '0–36'}
        </text>
        <text
          x={cx}
          y={cy + 20}
          fill="#94a3b8"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          textAnchor="middle"
        >
          {spinning ? 'LIVE RNG' : winColor ? winColor.toUpperCase() : 'EURO WHEEL'}
        </text>
      </svg>
    </div>
  );
}

export function RouletteTable({ session, onWalletChanged }: GameModuleProps) {
  const { user, apiBaseUrl, getIdToken, onOpenAuth } = session;
  const apiUrl = apiBaseUrl.replace(/\/+$/, '');

  const [profile, setProfile] = useState<RouletteProfileResponse | null>(null);
  const [chip, setChip] = useState(50);
  const [stagedBets, setStagedBets] = useState<Map<string, RouletteBet>>(() => new Map());
  const [lastBets, setLastBets] = useState<RouletteBet[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [lastResult, setLastResult] = useState<RouletteSpinResponse | null>(null);
  const [history, setHistory] = useState<{ num: number; color: RouletteColor }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!user || !apiUrl) return;
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(`${apiUrl}/roulette/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as RouletteProfileResponse;
      if (res.ok) setProfile(data);
    } catch {
      setError('Could not reach the Roulette AWS API.');
    }
  }, [user, apiUrl, getIdToken]);

  useEffect(() => {
    if (user) {
      void loadProfile();
    } else {
      setProfile(null);
    }
  }, [user, loadProfile]);

  const betsArray = useMemo(() => Array.from(stagedBets.values()), [stagedBets]);
  const totalWager = useMemo(() => betsArray.reduce((sum, b) => sum + b.amount, 0), [betsArray]);

  const addBet = (type: RouletteBetType, number?: number) => {
    if (spinning) return;
    setError(null);
    const key = betKey({ type, number });
    setStagedBets((prev) => {
      const next = new Map(prev);
      const existing = next.get(key);
      const currentTotal = Array.from(next.values()).reduce((s, b) => s + b.amount, 0);
      if (profile && currentTotal + chip > profile.balance) {
        setError('Not enough shared credits for that chip.');
        return prev;
      }
      if (currentTotal + chip > 2500) {
        setError('Maximum total wager per spin is 2,500 credits.');
        return prev;
      }
      if (!existing && next.size >= 12) {
        setError('Maximum 12 distinct bet spots per spin.');
        return prev;
      }
      next.set(key, {
        type,
        ...(type === 'straight' ? { number } : {}),
        amount: (existing?.amount ?? 0) + chip,
      });
      return next;
    });
  };

  const clearBets = () => {
    if (spinning) return;
    setStagedBets(new Map());
    setError(null);
  };

  const rebetLast = () => {
    if (spinning || lastBets.length === 0) return;
    const total = lastBets.reduce((s, b) => s + b.amount, 0);
    if (profile && total > profile.balance) {
      setError('Not enough credits to repeat your last spin.');
      return;
    }
    const next = new Map<string, RouletteBet>();
    for (const b of lastBets) next.set(betKey(b), { ...b });
    setStagedBets(next);
    setError(null);
  };

  const spin = async () => {
    if (!user || !apiUrl || betsArray.length === 0 || spinning) return;
    setSpinning(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Session expired — please sign in again.');
        setSpinning(false);
        return;
      }

      const res = await fetch(`${apiUrl}/roulette/spin`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ bets: betsArray }),
      });
      const payload = (await res.json()) as RouletteSpinResponse;
      if (!res.ok) {
        setError(payload.error || 'Spin failed.');
        setSpinning(false);
        return;
      }

      setLastBets(betsArray);
      // Calculate exact landing angle so winning pocket aligns under the top pointer
      const idx = EUROPEAN_WHEEL.indexOf(payload.winningNumber);
      const slice = 360 / EUROPEAN_WHEEL.length;
      const targetAngle = (360 - idx * slice) % 360;
      setRotationDeg((prev) => {
        const currentMod = ((prev % 360) + 360) % 360;
        const delta = (targetAngle - currentMod + 360) % 360;
        return prev + 360 * 4 + delta;
      });

      // Let the wheel animation finish before revealing the payout banner
      window.setTimeout(() => {
        setProfile(payload);
        setLastResult(payload);
        setHistory((prev) =>
          [{ num: payload.winningNumber, color: payload.winningColor }, ...prev].slice(0, 12),
        );
        setStagedBets(new Map());
        setSpinning(false);
        onWalletChanged?.();
      }, 2400);
    } catch {
      setError('Network error spinning the roulette wheel.');
      setSpinning(false);
    }
  };

  if (!user) {
    return (
      <div className="card" style={{ gap: 16, padding: 28 }}>
        <div className="card-top">
          <span className="badge factory-badge-rose mono">
            <Disc size={12} />
            European Single-Zero Roulette
          </span>
          <span className="badge badge-cyan mono">Shared DynamoDB Credits</span>
        </div>
        <div>
          <h3 style={{ fontSize: '1.35rem', marginBottom: 6 }}>Bowspirit European Roulette</h3>
          <p className="card-summary" style={{ maxWidth: 680 }}>
            Server-spun single-zero European wheel powered by Node <code>crypto.randomInt</code> on ARM64 Lambda.
            Stack multi-spot chips across Red/Black, Odd/Even, Dozens (2:1), and Straight-Up numbers (35:1) using
            your shared Bowspirit Credits bankroll.
          </p>
        </div>
        <div>
          <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('email')}>
            <Lock size={15} />
            Sign In to Spin the Wheel
          </button>
        </div>
      </div>
    );
  }

  const balance = profile?.balance ?? 0;
  const netTotal = profile?.netCredits ?? 0;

  return (
    <div className="rl-layout">
      <div className="bj-table">
        <div className="bj-topbar mono">
          <div className="bj-bankroll">
            <Coins size={18} color="var(--amber)" />
            <span>Balance:</span>
            <strong>{balance.toLocaleString()}</strong>
            <span style={{ color: 'var(--text-subtle)' }}>credits</span>
          </div>
          <div className="bj-stats">
            <span>
              Spins: <strong>{profile?.spinsPlayed ?? 0}</strong>
            </span>
            <span>
              Roulette Net:{' '}
              <strong style={{ color: netTotal >= 0 ? 'var(--green)' : '#fb7185' }}>
                {netTotal >= 0 ? '+' : ''}
                {netTotal.toLocaleString()}
              </strong>
            </span>
          </div>
        </div>

        {error && (
          <div className="auth-banner auth-banner-error" role="alert">
            <AlertTriangle size={15} />
            <span>{error}</span>
          </div>
        )}

        {balance <= 0 && !spinning && (
          <div className="bj-gate-callout">
            <div>
              <span className="badge badge-cyan mono" style={{ marginBottom: 4 }}>
                <Clock size={12} />
                10-Minute EventBridge Refill Active
              </span>
              <p className="card-summary" style={{ margin: 0 }}>
                Out of credits! Wait for the 10-minute refill cron or earn capital in Cabinet Factory.
              </p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => void loadProfile()}>
              <RefreshCw size={14} />
              Check Refill
            </button>
          </div>
        )}

        <div className="rl-stage">
          <RouletteWheelSvg
            rotationDeg={rotationDeg}
            winningNumber={lastResult?.winningNumber ?? null}
            spinning={spinning}
          />

          <div className="rl-board-area">
            {history.length > 0 && (
              <div className="rl-history mono">
                <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', marginRight: 4 }}>RECENT:</span>
                {history.map((h, i) => (
                  <span key={`${h.num}-${i}`} className={`rl-pill rl-pill-${h.color}`}>
                    {h.num}
                  </span>
                ))}
              </div>
            )}

            {/* Outside Bets */}
            <div className="rl-outside-grid mono">
              {(
                [
                  { type: 'dozen1', label: '1st 12 (2:1)' },
                  { type: 'dozen2', label: '2nd 12 (2:1)' },
                  { type: 'dozen3', label: '3rd 12 (2:1)' },
                ] as { type: RouletteBetType; label: string }[]
              ).map((spot) => {
                const amt = stagedBets.get(spot.type)?.amount ?? 0;
                return (
                  <button
                    key={spot.type}
                    type="button"
                    disabled={spinning}
                    className={`rl-spot ${amt > 0 ? 'has-chip' : ''}`}
                    onClick={() => addBet(spot.type)}
                  >
                    <span>{spot.label}</span>
                    {amt > 0 && <strong className="rl-chip-tag">{amt}</strong>}
                  </button>
                );
              })}
            </div>

            <div className="rl-even-grid mono">
              {(
                [
                  { type: 'low', label: '1–18', cls: '' },
                  { type: 'even', label: 'EVEN', cls: '' },
                  { type: 'red', label: 'RED', cls: 'rl-spot-red' },
                  { type: 'black', label: 'BLACK', cls: 'rl-spot-black' },
                  { type: 'odd', label: 'ODD', cls: '' },
                  { type: 'high', label: '19–36', cls: '' },
                ] as { type: RouletteBetType; label: string; cls: string }[]
              ).map((spot) => {
                const amt = stagedBets.get(spot.type)?.amount ?? 0;
                return (
                  <button
                    key={spot.type}
                    type="button"
                    disabled={spinning}
                    className={`rl-spot ${spot.cls} ${amt > 0 ? 'has-chip' : ''}`}
                    onClick={() => addBet(spot.type)}
                  >
                    <span>{spot.label}</span>
                    {amt > 0 && <strong className="rl-chip-tag">{amt}</strong>}
                  </button>
                );
              })}
            </div>

            {/* Straight-Up 0–36 Grid (35:1) */}
            <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-subtle)', marginTop: 4 }}>
              STRAIGHT-UP NUMBERS (35:1 PAYOUT)
            </div>
            <div className="rl-numbers-grid mono">
              <button
                type="button"
                disabled={spinning}
                className={`rl-num rl-num-green ${stagedBets.has('straight:0') ? 'has-chip' : ''}`}
                onClick={() => addBet('straight', 0)}
              >
                0{stagedBets.has('straight:0') ? ` (${stagedBets.get('straight:0')!.amount})` : ''}
              </button>
              {Array.from({ length: 36 }, (_, idx) => idx + 1).map((num) => {
                const col = pocketColor(num);
                const amt = stagedBets.get(`straight:${num}`)?.amount ?? 0;
                const isWinner = !spinning && lastResult?.winningNumber === num;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={spinning}
                    className={`rl-num rl-num-${col} ${amt > 0 ? 'has-chip' : ''} ${isWinner ? 'is-winner' : ''}`}
                    onClick={() => addBet('straight', num)}
                    title={`Bet ${chip} on #${num} (35:1)`}
                  >
                    {num}
                    {amt > 0 && <span className="rl-num-chip">{amt}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {lastResult && !spinning && (
          <div
            className={`bj-status-banner mono ${
              lastResult.netChange > 0 ? 'win' : lastResult.netChange === 0 ? 'push' : 'loss'
            }`}
          >
            {lastResult.message}
          </div>
        )}

        <div className="bj-controls">
          <div className="bj-chips mono">
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Chip:</span>
            {CHIP_VALUES.map((val) => (
              <button
                key={val}
                type="button"
                disabled={spinning}
                className={`filter-pill mono ${chip === val ? 'active' : ''}`}
                style={{ padding: '6px 11px', fontSize: '0.8rem' }}
                onClick={() => setChip(val)}
              >
                {val}
              </button>
            ))}
          </div>

          <div className="bj-action-row">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={spinning || lastBets.length === 0}
              onClick={rebetLast}
              style={{ padding: '8px 12px', fontSize: '0.8rem' }}
            >
              <RotateCcw size={14} />
              Rebet
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={spinning || betsArray.length === 0}
              onClick={clearBets}
              style={{ padding: '8px 12px', fontSize: '0.8rem' }}
            >
              <Trash2 size={14} />
              Clear
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={spinning || totalWager === 0 || totalWager > balance}
              onClick={() => void spin()}
            >
              <Disc size={15} />
              {spinning ? 'Spinning…' : `Spin Wheel (${totalWager.toLocaleString()} cr)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
