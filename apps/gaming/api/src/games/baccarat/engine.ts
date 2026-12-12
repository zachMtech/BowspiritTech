import { randomInt } from 'node:crypto';
import type { BaccaratBetSide, BaccaratWinner, Card, Rank, Suit } from '@bowspirit/shared/gaming';

export const MIN_BACCARAT_BET = 25;
export const MAX_BACCARAT_BET = 1000;

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function baccaratCardValue(card: Card): number {
  if (card.rank === 'A') return 1;
  if (card.rank === '10' || card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 0;
  return Number(card.rank);
}

export function baccaratHandTotal(cards: Card[]): number {
  const sum = cards.reduce((acc, card) => acc + baccaratCardValue(card), 0);
  return sum % 10;
}

/**
 * Authentic Casino Punto Banco Banker 3rd-card tableau when Player drew a 3rd card.
 */
export function shouldBankerDrawThird(bankerTotal: number, playerThirdVal: number | null): boolean {
  if (playerThirdVal === null) {
    // Player stood on 6 or 7 -> Banker draws on 0–5, stands on 6–7
    return bankerTotal <= 5;
  }
  if (bankerTotal <= 2) return true;
  if (bankerTotal === 3) return playerThirdVal !== 8;
  if (bankerTotal === 4) return playerThirdVal >= 2 && playerThirdVal <= 7;
  if (bankerTotal === 5) return playerThirdVal >= 4 && playerThirdVal <= 7;
  if (bankerTotal === 6) return playerThirdVal === 6 || playerThirdVal === 7;
  return false;
}

function drawShoeCards(count: number): Card[] {
  // Draw from a freshly shuffled 6-deck casino shoe slice without replacement
  const shoe: Card[] = [];
  for (let d = 0; d < 6; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        shoe.push({ rank, suit });
      }
    }
  }
  const drawn: Card[] = [];
  for (let i = 0; i < count; i++) {
    const idx = randomInt(i, shoe.length);
    const tmp = shoe[i];
    shoe[i] = shoe[idx];
    shoe[idx] = tmp;
    drawn.push(shoe[i]);
  }
  return drawn;
}

export function playBaccaratRound(
  betSide: BaccaratBetSide,
  betAmount: number,
  forcedCards?: Card[],
): {
  betSide: BaccaratBetSide;
  betAmount: number;
  playerCards: Card[];
  bankerCards: Card[];
  playerTotal: number;
  bankerTotal: number;
  winner: BaccaratWinner;
  natural: boolean;
  payout: number;
  netChange: number;
  message: string;
} {
  const cards = forcedCards ? [...forcedCards] : drawShoeCards(6);
  let cursor = 0;
  const nextCard = () => cards[cursor++];

  // Standard alternating deal: P1, B1, P2, B2
  const playerCards: Card[] = [nextCard()];
  const bankerCards: Card[] = [nextCard()];
  playerCards.push(nextCard());
  bankerCards.push(nextCard());

  let playerTotal = baccaratHandTotal(playerCards);
  let bankerTotal = baccaratHandTotal(bankerCards);
  const natural = playerTotal >= 8 || bankerTotal >= 8;

  if (!natural) {
    let playerThirdVal: number | null = null;
    if (playerTotal <= 5) {
      const p3 = nextCard();
      playerCards.push(p3);
      playerThirdVal = baccaratCardValue(p3);
      playerTotal = baccaratHandTotal(playerCards);
    }

    if (shouldBankerDrawThird(bankerTotal, playerThirdVal)) {
      bankerCards.push(nextCard());
      bankerTotal = baccaratHandTotal(bankerCards);
    }
  }

  const winner: BaccaratWinner =
    playerTotal > bankerTotal ? 'player' : bankerTotal > playerTotal ? 'banker' : 'tie';

  let payout = 0;
  if (winner === 'tie') {
    if (betSide === 'tie') {
      payout = betAmount * 9; // 8:1 payout + original stake
    } else {
      payout = betAmount; // Player & Banker bets push on Tie
    }
  } else if (winner === betSide) {
    if (betSide === 'player') {
      payout = betAmount * 2; // 1:1
    } else if (betSide === 'banker') {
      // Standard 5% Banker commission (0.95:1)
      payout = betAmount + Math.floor(betAmount * 0.95);
    }
  }

  const netChange = payout - betAmount;
  const natPrefix = natural ? 'Natural! ' : '';
  let message: string;
  if (winner === 'tie') {
    message =
      betSide === 'tie'
        ? `${natPrefix}Tie at ${playerTotal}! Paid 8:1 (+${netChange.toLocaleString()} credits).`
        : `${natPrefix}Tie at ${playerTotal} — Push! Your ${betSide} bet was returned.`;
  } else if (netChange > 0) {
    const winLabel = winner === 'player' ? 'Player' : 'Banker';
    message = `${natPrefix}${winLabel} wins ${Math.max(playerTotal, bankerTotal)}–${Math.min(playerTotal, bankerTotal)} (+${netChange.toLocaleString()} credits).`;
  } else {
    const winLabel = winner === 'player' ? 'Player' : 'Banker';
    message = `${natPrefix}${winLabel} wins ${Math.max(playerTotal, bankerTotal)}–${Math.min(playerTotal, bankerTotal)}.`;
  }

  return {
    betSide,
    betAmount,
    playerCards,
    bankerCards,
    playerTotal,
    bankerTotal,
    winner,
    natural,
    payout,
    netChange,
    message,
  };
}
