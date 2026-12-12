import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Coins,
  Crown,
  Lock,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type {
  BaccaratBetSide,
  BaccaratDealResponse,
  BaccaratProfileResponse,
  BaccaratWinner,
  Card,
  Suit,
} from '@bowspirit/shared/gaming';
import type { GameModuleProps } from '../../types.js';
import '../../styles/gaming.css';

const BET_CHIPS = [25, 50, 100, 250, 500];

const SUIT_META: Record<Suit, { symbol: string; red: boolean }> = {
  S: { symbol: '♠', red: false },
  C: { symbol: '♣', red: false },
  H: { symbol: '♥', red: true },
  D: { symbol: '♦', red: true },
};

function BaccaratCard({ card }: { card: Card }) {
  const meta = SUIT_META[card.suit];
  return (
    <div className={`bj-card ${meta.red ? 'bj-red' : 'bj-black'}`}>
      <span className="bj-corner">
        {card.rank}
        <br />
        {meta.symbol}
      </span>
      <span className="bj-center-pip">{meta.symbol}</span>
      <span className="bj-corner bj-corner-br">
        {card.rank}
        <br />
        {meta.symbol}
      </span>
    </div>
  );
}

export function BaccaratTable({ session, onWalletChanged }: GameModuleProps) {
  const { user, apiBaseUrl, getIdToken, onOpenAuth } = session;
  const apiUrl = apiBaseUrl.replace(/\/+$/, '');

  const [profile, setProfile] = useState<BaccaratProfileResponse | null>(null);
  const [side, setSide] = useState<BaccaratBetSide>('banker');
  const [betAmount, setBetAmount] = useState(100);
  const [lastRound, setLastRound] = useState<BaccaratDealResponse | null>(null);
  const [roadmap, setRoadmap] = useState<BaccaratWinner[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!user || !apiUrl) return;
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(`${apiUrl}/baccarat/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as BaccaratProfileResponse;
      if (res.ok) setProfile(data);
    } catch {
      setError('Could not reach the Baccarat AWS API.');
    }
  }, [user, apiUrl, getIdToken]);

  useEffect(() => {
    if (user) {
      void loadProfile();
    } else {
      setProfile(null);
    }
  }, [user, loadProfile]);

  const deal = async () => {
    if (!user || !apiUrl || busy) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Session expired — please sign in again.');
        return;
      }

      const res = await fetch(`${apiUrl}/baccarat/deal`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ side, amount: betAmount }),
      });
      const payload = (await res.json()) as BaccaratDealResponse;
      if (!res.ok) {
        setError(payload.error || 'Unable to deal Baccarat hand.');
        return;
      }

      setProfile(payload);
      setLastRound(payload);
      setRoadmap((prev) => [payload.winner, ...prev].slice(0, 18));
      onWalletChanged?.();
    } catch {
      setError('Network error dealing Baccarat hand.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="card" style={{ gap: 16, padding: 28 }}>
        <div className="card-top">
          <span className="badge badge-green mono">
            <Crown size={12} />
            Punto Banco Baccarat
          </span>
          <span className="badge badge-cyan mono">Shared DynamoDB Credits</span>
        </div>
        <div>
          <h3 style={{ fontSize: '1.35rem', marginBottom: 6 }}>Bowspirit Punto Banco Baccarat</h3>
          <p className="card-summary" style={{ maxWidth: 680 }}>
            High-roller 6-deck casino Baccarat with authentic 3rd-card Player &amp; Banker drawing rules, Natural 8/9
            detection, Player (1:1), Banker (0.95:1), and Tie (8:1) payouts — all settled atomically on your shared
            DynamoDB bankroll.
          </p>
        </div>
        <div>
          <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('email')}>
            <Lock size={15} />
            Sign In to Take a Seat
          </button>
        </div>
      </div>
    );
  }

  const balance = profile?.balance ?? 0;
  const netTotal = profile?.netCredits ?? 0;

  return (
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
            Hands: <strong>{profile?.roundsPlayed ?? 0}</strong>
          </span>
          <span>
            Baccarat Net:{' '}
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

      {balance < 25 && (
        <div className="bj-gate-callout">
          <div>
            <span className="badge badge-cyan mono" style={{ marginBottom: 4 }}>
              <Clock size={12} />
              10-Minute EventBridge Refill Active
            </span>
            <p className="card-summary" style={{ margin: 0 }}>
              Need at least 25 credits to play. Wait for the 10-minute refill cron or earn credits in Cabinet Factory.
            </p>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => void loadProfile()}>
            <RefreshCw size={14} />
            Check Refill
          </button>
        </div>
      )}

      <div className="bj-felt">
        {!lastRound ? (
          <div className="bj-empty">
            <div className="mono" style={{ color: 'var(--accent)', fontSize: '0.82rem', marginBottom: 6 }}>
              6-DECK SHOE · PLAYER 1:1 · BANKER 0.95:1 · TIE 8:1
            </div>
            <p style={{ margin: 0, color: 'var(--text-muted)', maxWidth: 460 }}>
              Choose <strong>Player</strong>, <strong>Banker</strong>, or <strong>Tie</strong> below and click{' '}
              <strong>Deal Hand</strong>. Closest hand to 9 wins!
            </p>
          </div>
        ) : (
          <div className="bac-arena">
            <div className={`bac-side ${lastRound.winner === 'player' ? 'bac-winner-player' : ''}`}>
              <div className="bj-seat-label mono" style={{ justifyContent: 'space-between' }}>
                <span style={{ color: '#38bdf8', fontWeight: 700 }}>PLAYER</span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {lastRound.natural && lastRound.playerTotal >= 8 && (
                    <span className="badge badge-amber">NATURAL</span>
                  )}
                  <span className="tag" style={{ fontSize: '0.9rem', fontWeight: 800 }}>
                    {lastRound.playerTotal}
                  </span>
                </div>
              </div>
              <div className="bj-card-row">
                {lastRound.playerCards.map((c, i) => (
                  <BaccaratCard key={`p-${i}`} card={c} />
                ))}
              </div>
            </div>

            <div className={`bac-side ${lastRound.winner === 'banker' ? 'bac-winner-banker' : ''}`}>
              <div className="bj-seat-label mono" style={{ justifyContent: 'space-between' }}>
                <span style={{ color: '#fda4af', fontWeight: 700 }}>BANKER</span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {lastRound.natural && lastRound.bankerTotal >= 8 && (
                    <span className="badge badge-amber">NATURAL</span>
                  )}
                  <span className="tag" style={{ fontSize: '0.9rem', fontWeight: 800 }}>
                    {lastRound.bankerTotal}
                  </span>
                </div>
              </div>
              <div className="bj-card-row">
                {lastRound.bankerCards.map((c, i) => (
                  <BaccaratCard key={`b-${i}`} card={c} />
                ))}
              </div>
            </div>
          </div>
        )}

        {lastRound && (
          <div
            className={`bj-status-banner mono ${
              lastRound.netChange > 0 ? 'win' : lastRound.netChange === 0 ? 'push' : 'loss'
            }`}
            style={{ marginTop: 16 }}
          >
            {lastRound.message}
          </div>
        )}
      </div>

      {roadmap.length > 0 && (
        <div className="rl-history mono">
          <span style={{ fontSize: '0.7rem', color: 'var(--text-subtle)', marginRight: 4 }}>SHOE ROADMAP:</span>
          {roadmap.map((w, idx) => (
            <span key={`${w}-${idx}`} className={`bac-bead bac-bead-${w}`} title={w.toUpperCase()}>
              {w === 'player' ? 'P' : w === 'banker' ? 'B' : 'T'}
            </span>
          ))}
        </div>
      )}

      {/* Side Selector */}
      <div className="bac-bet-sides mono">
        {(
          [
            { id: 'player', label: 'PLAYER', odds: 'Pays 1:1', accent: '#38bdf8' },
            { id: 'tie', label: 'TIE', odds: 'Pays 8:1', accent: '#34d399' },
            { id: 'banker', label: 'BANKER', odds: 'Pays 0.95:1', accent: '#f43f5e' },
          ] as { id: BaccaratBetSide; label: string; odds: string; accent: string }[]
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            disabled={busy}
            className={`bac-side-btn ${side === opt.id ? 'is-selected' : ''}`}
            style={{ borderColor: side === opt.id ? opt.accent : undefined }}
            onClick={() => setSide(opt.id)}
          >
            <strong style={{ color: opt.accent, fontSize: '0.95rem' }}>{opt.label}</strong>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{opt.odds}</span>
          </button>
        ))}
      </div>

      <div className="bj-controls">
        <div className="bj-chips mono">
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Wager:</span>
          {BET_CHIPS.map((val) => (
            <button
              key={val}
              type="button"
              disabled={busy}
              className={`filter-pill mono ${betAmount === val ? 'active' : ''}`}
              style={{ padding: '6px 11px', fontSize: '0.8rem' }}
              onClick={() => setBetAmount(val)}
            >
              {val}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || balance < betAmount}
          onClick={() => void deal()}
        >
          <Sparkles size={15} />
          {busy ? 'Dealing…' : `Deal ${side.toUpperCase()} (${betAmount} cr)`}
        </button>
      </div>
    </div>
  );
}
