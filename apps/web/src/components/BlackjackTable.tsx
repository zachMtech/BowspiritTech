import { useCallback, useEffect, useState } from 'react';
import { Clock, Coins, Lock, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';

type Suit = 'S' | 'H' | 'D' | 'C';
type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

interface Card {
  rank: Rank;
  suit: Suit;
}

type HandOutcome =
  | 'playing'
  | 'blackjack'
  | 'player_win'
  | 'dealer_win'
  | 'push'
  | 'player_bust'
  | 'dealer_bust';

interface HandView {
  bet: number;
  playerCards: Card[];
  playerTotal: number;
  playerSoft: boolean;
  dealerCards: (Card | { hidden: true })[];
  dealerTotal: number;
  status: HandOutcome;
  payout: number;
  netChange: number;
  canDouble: boolean;
  message: string;
}

interface LeaderboardEntry {
  displayName: string;
  balance: number;
  handsWon: number;
  handsPlayed: number;
  peakBalance: number;
}

interface ProfileResponse {
  balance: number;
  startingCredits: number;
  handsPlayed: number;
  handsWon: number;
  peakBalance: number;
  outOfCredits: boolean;
  lastRefillAt: string | null;
  hand: HandView | null;
  error?: string;
}

interface BlackjackTableProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

interface GuestSavedState {
  balance: number;
  handsPlayed: number;
  handsWon: number;
  peakBalance: number;
  lockedAfterWin: boolean;
  lastWinProfit: number;
}

const STARTING_CREDITS = 1000;
const BET_OPTIONS = [25, 50, 100, 250, 500];
const GAME_API_URL = (import.meta.env.VITE_GAME_API_URL || '').replace(/\/+$/, '');
const GUEST_STORAGE_KEY = 'bowspirit_bj_guest_v1';

function loadGuestState(): GuestSavedState | null {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestSavedState>;
    if (typeof parsed.balance !== 'number' || typeof parsed.handsPlayed !== 'number') return null;
    return {
      balance: parsed.balance,
      handsPlayed: parsed.handsPlayed,
      handsWon: parsed.handsWon ?? 0,
      peakBalance: parsed.peakBalance ?? Math.max(STARTING_CREDITS, parsed.balance),
      lockedAfterWin: Boolean(parsed.lockedAfterWin),
      lastWinProfit: parsed.lastWinProfit ?? 0,
    };
  } catch {
    return null;
  }
}

function saveGuestState(state: GuestSavedState) {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function clearGuestState() {
  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

const SUIT_SYMBOLS: Record<Suit, { symbol: string; red: boolean }> = {
  S: { symbol: '♠', red: false },
  C: { symbol: '♣', red: false },
  H: { symbol: '♥', red: true },
  D: { symbol: '♦', red: true },
};

// Local guest trial engine (used strictly for the free unauthenticated preview hand until first win)
const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function createGuestDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function evalCards(cards: Card[]) {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      total += 11;
      aces += 1;
    } else if (c.rank === 'K' || c.rank === 'Q' || c.rank === 'J') {
      total += 10;
    } else {
      total += Number(c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0, isBlackjack: cards.length === 2 && total === 21 };
}

function isWinOutcome(status: HandOutcome): boolean {
  return status === 'blackjack' || status === 'player_win' || status === 'dealer_bust';
}

function PlayingCard({ card }: { card: Card | { hidden: true } }) {
  if ('hidden' in card) {
    return (
      <div className="bj-card bj-card-back" aria-label="Face-down card">
        <img src="/bowspirit-emblem.png" alt="" width={34} height={34} />
      </div>
    );
  }
  const suitMeta = SUIT_SYMBOLS[card.suit];
  return (
    <div className={`bj-card ${suitMeta.red ? 'bj-red' : 'bj-black'}`}>
      <span className="bj-corner mono">
        {card.rank}
        <br />
        {suitMeta.symbol}
      </span>
      <span className="bj-center-pip">{suitMeta.symbol}</span>
      <span className="bj-corner bj-corner-br mono">
        {card.rank}
        <br />
        {suitMeta.symbol}
      </span>
    </div>
  );
}

export function BlackjackTable({ onOpenAuth }: BlackjackTableProps) {
  const { user, getIdToken } = useAuth();

  // Initialize from saved guest session if unauthenticated so earnings/losses persist across nav/refresh
  const initialGuest = !user ? loadGuestState() : null;

  // Shared display state
  const [balance, setBalance] = useState(initialGuest?.balance ?? STARTING_CREDITS);
  const [bet, setBet] = useState(100);
  const [handsPlayed, setHandsPlayed] = useState(initialGuest?.handsPlayed ?? 0);
  const [handsWon, setHandsWon] = useState(initialGuest?.handsWon ?? 0);
  const [peakBalance, setPeakBalance] = useState(initialGuest?.peakBalance ?? STARTING_CREDITS);
  const [hand, setHand] = useState<HandView | null>(null);
  const [lastRefillAt, setLastRefillAt] = useState<string | null>(null);

  // Guest trial state (locks further hands once guest wins a hand!)
  const [guestDeck, setGuestDeck] = useState<Card[]>([]);
  const [guestDealerFull, setGuestDealerFull] = useState<Card[]>([]);
  const [guestWonProfit, setGuestWonProfit] = useState<number | null>(
    initialGuest?.lockedAfterWin ? initialGuest.lastWinProfit : null,
  );

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLiveApi = Boolean(user && GAME_API_URL);
  const guestLockedAfterWin = !user && guestWonProfit !== null;

  const fetchLeaderboard = useCallback(async () => {
    if (!GAME_API_URL) return;
    try {
      const res = await fetch(`${GAME_API_URL}/blackjack/leaderboard`);
      if (res.ok) {
        const data = (await res.json()) as { leaders?: LeaderboardEntry[] };
        setLeaderboard(data.leaders ?? []);
      }
    } catch {
      // Non-critical
    }
  }, []);

  const syncServerProfile = useCallback(
    async (carryover?: GuestSavedState | null) => {
      if (!user || !GAME_API_URL) return;
      setBusy(true);
      setError(null);
      try {
        const token = await getIdToken();
        if (!token) return;
        const params = new URLSearchParams();
        if (carryover && carryover.handsPlayed > 0) {
          params.set('guestBalance', String(Math.floor(carryover.balance)));
          params.set('guestHandsPlayed', String(Math.floor(carryover.handsPlayed)));
          params.set('guestHandsWon', String(Math.floor(carryover.handsWon)));
          params.set('guestPeakBalance', String(Math.floor(carryover.peakBalance)));
        }
        const query = params.toString() ? `?${params.toString()}` : '';
        const res = await fetch(`${GAME_API_URL}/blackjack/profile${query}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as ProfileResponse;
        if (!res.ok) {
          setError(data.error || 'Unable to load balance.');
          return;
        }
        setBalance(data.balance);
        setHandsPlayed(data.handsPlayed);
        setHandsWon(data.handsWon);
        setPeakBalance(data.peakBalance);
        setLastRefillAt(data.lastRefillAt);
        setHand(data.hand);
        if (carryover) {
          clearGuestState();
          setGuestWonProfit(null);
          void fetchLeaderboard();
        }
      } catch {
        setError('Could not reach the Blackjack AWS API.');
      } finally {
        setBusy(false);
      }
    },
    [user, getIdToken, fetchLeaderboard],
  );

  useEffect(() => {
    void fetchLeaderboard();
  }, [fetchLeaderboard]);

  useEffect(() => {
    if (user && GAME_API_URL) {
      const savedGuest = loadGuestState();
      void syncServerProfile(savedGuest);
    } else if (!user) {
      const savedGuest = loadGuestState();
      setBalance(savedGuest?.balance ?? STARTING_CREDITS);
      setHandsPlayed(savedGuest?.handsPlayed ?? 0);
      setHandsWon(savedGuest?.handsWon ?? 0);
      setPeakBalance(savedGuest?.peakBalance ?? STARTING_CREDITS);
      setGuestWonProfit(savedGuest?.lockedAfterWin ? savedGuest.lastWinProfit : null);
      setHand(null);
      setLastRefillAt(null);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // --- Guest Resolution Helper ---
  const resolveGuestHand = (
    playerCards: Card[],
    dealerStart: Card[],
    deckRemaining: Card[],
    wager: number,
    doubled: boolean,
    currentBalanceAfterBet: number,
  ) => {
    const pEval = evalCards(playerCards);
    const dealerCards = [...dealerStart];
    const deck = [...deckRemaining];

    let status: Exclude<HandOutcome, 'playing'>;
    let payout = 0;
    let message = '';

    if (pEval.total > 21) {
      status = 'player_bust';
      message = `Bust (${pEval.total}). Dealer takes the hand.`;
    } else if (pEval.isBlackjack && !doubled) {
      const dInit = evalCards(dealerCards);
      if (dInit.isBlackjack) {
        status = 'push';
        payout = wager;
        message = 'Both hit Blackjack — Push! Bet returned.';
      } else {
        status = 'blackjack';
        payout = Math.floor(wager * 2.5);
        message = `Blackjack! Paid 3:2 (+${payout - wager} credits).`;
      }
    } else {
      let dEval = evalCards(dealerCards);
      if (dEval.isBlackjack) {
        status = 'dealer_win';
        message = 'Dealer has Blackjack.';
      } else {
        while (dEval.total < 17 && deck.length > 0) {
          dealerCards.push(deck.pop()!);
          dEval = evalCards(dealerCards);
        }
        if (dEval.total > 21) {
          status = 'dealer_bust';
          payout = wager * 2;
          message = `Dealer busts (${dEval.total})! You win +${wager} credits.`;
        } else if (pEval.total > dEval.total) {
          status = 'player_win';
          payout = wager * 2;
          message = `You win ${pEval.total} vs ${dEval.total} (+${wager} credits).`;
        } else if (pEval.total < dEval.total) {
          status = 'dealer_win';
          message = `Dealer wins ${dEval.total} vs ${pEval.total}.`;
        } else {
          status = 'push';
          payout = wager;
          message = `Push at ${pEval.total}. Bet returned.`;
        }
      }
    }

    const nextBalance = currentBalanceAfterBet + payout;
    const won = isWinOutcome(status);
    const dFinal = evalCards(dealerCards);
    const nextHandsPlayed = handsPlayed + 1;
    const nextHandsWon = handsWon + (won ? 1 : 0);
    const nextPeak = Math.max(peakBalance, nextBalance);
    const winProfit = won ? payout - wager : 0;

    setBalance(nextBalance);
    setHandsPlayed(nextHandsPlayed);
    setHandsWon(nextHandsWon);
    if (won) {
      setGuestWonProfit(winProfit);
    }
    setPeakBalance(nextPeak);

    // Persist exact guest earnings/losses across navigation & email confirmation
    saveGuestState({
      balance: nextBalance,
      handsPlayed: nextHandsPlayed,
      handsWon: nextHandsWon,
      peakBalance: nextPeak,
      lockedAfterWin: won,
      lastWinProfit: winProfit,
    });

    setHand({
      bet: wager,
      playerCards,
      playerTotal: pEval.total,
      playerSoft: pEval.soft,
      dealerCards,
      dealerTotal: dFinal.total,
      status,
      payout,
      netChange: payout - wager,
      canDouble: false,
      message,
    });
  };

  // --- Deal ---
  const handleDeal = async () => {
    setError(null);

    if (guestLockedAfterWin) {
      onOpenAuth('email');
      return;
    }

    const effectiveBet = Math.min(bet, balance);
    if (effectiveBet < 25) {
      setError(
        user
          ? 'Out of credits! The AWS EventBridge cron refills broke accounts to 1,000 credits every 10 minutes.'
          : 'Out of trial credits! Sign in to get 1,000 saved credits with automatic 10-minute refills.',
      );
      return;
    }

    if (isLiveApi) {
      setBusy(true);
      try {
        const token = await getIdToken();
        if (!token) {
          setError('Session expired — please sign in again.');
          return;
        }
        const res = await fetch(`${GAME_API_URL}/blackjack/deal`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ bet: effectiveBet }),
        });
        const data = (await res.json()) as ProfileResponse;
        if (!res.ok) {
          setError(data.error || 'Could not deal hand.');
          if (typeof data.balance === 'number') setBalance(data.balance);
          return;
        }
        setBalance(data.balance);
        setHandsPlayed(data.handsPlayed);
        setHandsWon(data.handsWon);
        setPeakBalance(data.peakBalance);
        setHand(data.hand);
        if (data.hand && data.hand.status !== 'playing') {
          void fetchLeaderboard();
        }
      } catch {
        setError('Network error dealing hand.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Guest trial deal
    const deck = createGuestDeck();
    const playerCards = [deck.pop()!, deck.pop()!];
    const dealerCards = [deck.pop()!, deck.pop()!];
    const nextBalance = balance - effectiveBet;

    setGuestDeck(deck);
    setGuestDealerFull(dealerCards);
    setBalance(nextBalance);

    const pEval = evalCards(playerCards);
    const dEval = evalCards(dealerCards);

    if (pEval.isBlackjack || dEval.isBlackjack) {
      resolveGuestHand(playerCards, dealerCards, deck, effectiveBet, false, nextBalance);
      return;
    }

    const upEval = evalCards([dealerCards[0]]);
    setHand({
      bet: effectiveBet,
      playerCards,
      playerTotal: pEval.total,
      playerSoft: pEval.soft,
      dealerCards: [dealerCards[0], { hidden: true }],
      dealerTotal: upEval.total,
      status: 'playing',
      payout: 0,
      netChange: -effectiveBet,
      canDouble: nextBalance >= effectiveBet,
      message: 'Hit, Stand, or Double Down.',
    });
  };

  // --- Hit / Stand / Double ---
  const handleAction = async (action: 'hit' | 'stand' | 'double') => {
    if (!hand || hand.status !== 'playing') return;
    setError(null);

    if (isLiveApi) {
      setBusy(true);
      try {
        const token = await getIdToken();
        if (!token) {
          setError('Session expired — please sign in again.');
          return;
        }
        const res = await fetch(`${GAME_API_URL}/blackjack/action`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ action }),
        });
        const data = (await res.json()) as ProfileResponse;
        if (!res.ok) {
          setError(data.error || 'Action failed.');
          return;
        }
        setBalance(data.balance);
        setHandsPlayed(data.handsPlayed);
        setHandsWon(data.handsWon);
        setPeakBalance(data.peakBalance);
        setHand(data.hand);
        if (data.hand && data.hand.status !== 'playing') {
          void fetchLeaderboard();
        }
      } catch {
        setError('Network error performing action.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Guest trial action
    const deck = [...guestDeck];
    const playerCards = [...hand.playerCards];

    if (action === 'stand') {
      resolveGuestHand(playerCards, guestDealerFull, deck, hand.bet, false, balance);
      return;
    }

    if (action === 'double') {
      if (balance < hand.bet) return;
      const nextBal = balance - hand.bet;
      const nextWager = hand.bet * 2;
      playerCards.push(deck.pop()!);
      setGuestDeck(deck);
      resolveGuestHand(playerCards, guestDealerFull, deck, nextWager, true, nextBal);
      return;
    }

    // Hit
    playerCards.push(deck.pop()!);
    setGuestDeck(deck);
    const pEval = evalCards(playerCards);
    if (pEval.total >= 21) {
      resolveGuestHand(playerCards, guestDealerFull, deck, hand.bet, false, balance);
      return;
    }

    setHand({
      ...hand,
      playerCards,
      playerTotal: pEval.total,
      playerSoft: pEval.soft,
      canDouble: false,
      message: 'Hit or Stand.',
    });
  };

  const isPlaying = hand?.status === 'playing';
  const outOfCredits = !isPlaying && balance < 25;

  return (
    <section id="blackjack" className="section" style={{ paddingTop: 12, paddingBottom: 48 }}>
      <div className="container">
        <div className="section-header" style={{ marginBottom: 22 }}>
          <span className="eyebrow mono">
            <Sparkles size={15} />
            Live AWS Serverless Arcade
          </span>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <h2 className="section-title">Bowspirit Blackjack</h2>
            <span className={`badge mono ${isLiveApi ? 'badge-green' : 'badge-cyan'}`}>
              {isLiveApi ? 'AWS DynamoDB · Live Balance' : 'Free Trial · Win a Hand to Bank Credits'}
            </span>
          </div>
          <p className="section-subtitle">
            Start with 1,000 credits and play a free hand right here. Win a hand, sign in to persist your bankroll in{' '}
            <strong>DynamoDB</strong> via a Cognito JWT API, and if you ever bust out to zero an{' '}
            <strong>AWS EventBridge 10-minute cron</strong> automatically refills you back to 1,000.
          </p>
        </div>

        <div className="bj-layout">
          <div className="bj-table">
            {/* Top Balance & Stats Bar */}
            <div className="bj-topbar mono">
              <div className="bj-bankroll">
                <Coins size={18} color="var(--amber)" />
                <span>Balance:</span>
                <strong>{balance.toLocaleString()}</strong>
                <span style={{ color: 'var(--text-subtle)' }}>credits</span>
              </div>
              <div className="bj-stats">
                <span>
                  Won: <strong>{handsWon}</strong>/{handsPlayed}
                </span>
                <span>
                  Peak: <strong style={{ color: 'var(--accent)' }}>{peakBalance.toLocaleString()}</strong>
                </span>
              </div>
            </div>

            {error && (
              <div className="auth-banner auth-banner-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            {/* Felt Play Area */}
            <div className="bj-felt">
              {!hand ? (
                <div className="bj-empty">
                  <div className="mono" style={{ color: 'var(--accent)', fontSize: '0.82rem', marginBottom: 6 }}>
                    DEALER STANDS ON ALL 17s · BLACKJACK PAYS 3:2
                  </div>
                  <p style={{ margin: 0, color: 'var(--text-muted)', maxWidth: 420 }}>
                    Pick your wager below and click <strong>Deal Hand</strong> to play.
                  </p>
                </div>
              ) : (
                <div className="bj-hands">
                  <div className="bj-seat">
                    <div className="bj-seat-label mono">
                      <span>DEALER</span>
                      <span className="tag">
                        {hand.status === 'playing' ? `${hand.dealerTotal} + ?` : hand.dealerTotal}
                      </span>
                    </div>
                    <div className="bj-card-row">
                      {hand.dealerCards.map((c, idx) => (
                        <PlayingCard key={`d-${idx}`} card={c} />
                      ))}
                    </div>
                  </div>

                  <div className="bj-seat">
                    <div className="bj-seat-label mono">
                      <span>{user ? user.name.toUpperCase() : 'YOU (GUEST)'}</span>
                      <span className="tag">
                        {hand.playerTotal}
                        {hand.playerSoft && hand.playerTotal <= 21 && hand.status === 'playing' ? ' (soft)' : ''}
                      </span>
                      <span className="badge badge-amber">Bet: {hand.bet}</span>
                    </div>
                    <div className="bj-card-row">
                      {hand.playerCards.map((c, idx) => (
                        <PlayingCard key={`p-${idx}`} card={c} />
                      ))}
                    </div>
                  </div>

                  <div
                    className={`bj-status-banner mono ${
                      isWinOutcome(hand.status)
                        ? 'win'
                        : hand.status === 'push'
                          ? 'push'
                          : hand.status === 'playing'
                            ? 'playing'
                            : 'loss'
                    }`}
                  >
                    {hand.message}
                  </div>
                </div>
              )}
            </div>

            {/* Guest Win Gate */}
            {guestLockedAfterWin ? (
              <div className="bj-gate-callout">
                <div>
                  <span className="badge badge-amber mono" style={{ marginBottom: 6 }}>
                    <Trophy size={12} />
                    Winner! +{guestWonProfit} Credits Ready to Bank
                  </span>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1.08rem' }}>
                    Sign in or create an account to keep playing
                  </h3>
                  <p className="card-summary" style={{ margin: 0 }}>
                    Verify your email to save your balance to AWS DynamoDB, join the leaderboard, and unlock automatic
                    10-minute credit refills if you ever run dry.
                  </p>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('email')}>
                  <Lock size={15} />
                  Bank Win &amp; Continue
                </button>
              </div>
            ) : outOfCredits && user ? (
              <div className="bj-gate-callout">
                <div>
                  <span className="badge badge-cyan mono" style={{ marginBottom: 6 }}>
                    <Clock size={12} />
                    EventBridge 10-Min Auto-Refill Active
                  </span>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1.05rem' }}>You&apos;re out of credits!</h3>
                  <p className="card-summary" style={{ margin: 0 }}>
                    An AWS EventBridge cron runs every 10 minutes to refill broke accounts back to{' '}
                    <strong>1,000 credits</strong>.
                    {lastRefillAt ? ` Last refill: ${new Date(lastRefillAt).toLocaleTimeString()}.` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => void syncServerProfile()}
                >
                  <RefreshCw size={15} />
                  {busy ? 'Checking…' : 'Check Balance'}
                </button>
              </div>
            ) : (
              /* Controls Bar */
              <div className="bj-controls">
                {!isPlaying ? (
                  <>
                    <div className="bj-chips">
                      <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-subtle)' }}>
                        WAGER:
                      </span>
                      {BET_OPTIONS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          disabled={amt > balance && balance >= 25}
                          className={`filter-pill mono ${bet === amt ? 'active' : ''}`}
                          onClick={() => setBet(amt)}
                        >
                          {amt}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => void handleDeal()}
                    >
                      {busy ? 'Dealing…' : hand ? 'Deal Next Hand' : 'Deal Hand'}
                    </button>
                  </>
                ) : (
                  <div className="bj-action-row">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => void handleAction('hit')}
                    >
                      Hit
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => void handleAction('stand')}
                    >
                      Stand
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy || !hand.canDouble}
                      style={{ opacity: !hand.canDouble ? 0.45 : 1 }}
                      onClick={() => void handleAction('double')}
                    >
                      Double Down
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Side Panel: Leaderboard + AWS Architecture Spec */}
          <aside className="bj-sidebar">
            <div className="card" style={{ gap: 12 }}>
              <div className="card-top">
                <span className="badge badge-amber mono">
                  <Trophy size={12} />
                  Top Chip Leaders
                </span>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                  DynamoDB
                </span>
              </div>

              {leaderboard.length === 0 ? (
                <p className="card-summary" style={{ fontSize: '0.84rem' }}>
                  No saved bankrolls yet — win a hand and sign in to claim #1 on the leaderboard!
                </p>
              ) : (
                <div className="bj-leader-list mono">
                  {leaderboard.map((entry, idx) => (
                    <div key={`${entry.displayName}-${idx}`} className="bj-leader-row">
                      <span>
                        <strong style={{ color: idx === 0 ? 'var(--amber)' : 'var(--text-subtle)' }}>
                          #{idx + 1}
                        </strong>{' '}
                        {entry.displayName}
                      </span>
                      <strong style={{ color: 'var(--green)' }}>{entry.balance.toLocaleString()}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card" style={{ gap: 10 }}>
              <span className="badge badge-cyan mono" style={{ alignSelf: 'flex-start' }}>
                How This Table Runs
              </span>
              <ul className="bullet-list" style={{ fontSize: '0.82rem' }}>
                <li>
                  <strong>Server-Side Shuffle:</strong> Authenticated hands shuffle via Node <code>crypto.randomInt</code>{' '}
                  in Lambda — hole card never touches the browser until Stand.
                </li>
                <li>
                  <strong>Atomic Ledger:</strong> DynamoDB conditional updates prevent concurrent double-betting.
                </li>
                <li>
                  <strong>10-Min Refill Cron:</strong> EventBridge triggers a Lambda querying a sparse GSI (
                  <code>OutOfCreditsIndex</code>) to reset 0-credit accounts back to 1,000 without table scans.
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
