import { randomInt } from 'node:crypto';

export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface Card {
  rank: Rank;
  suit: Suit;
}

export type HandOutcome =
  | 'playing'
  | 'blackjack'
  | 'player_win'
  | 'dealer_win'
  | 'push'
  | 'player_bust'
  | 'dealer_bust';

export interface ActiveHand {
  bet: number;
  deck: Card[];
  playerCards: Card[];
  dealerCards: Card[];
  doubled: boolean;
}

export interface HandView {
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

export const STARTING_CREDITS = 1000;
export const MIN_BET = 25;
export const MAX_BET = 500;

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function createShuffledDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  // Fisher-Yates shuffle using crypto.randomInt
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function evaluateCards(cards: Card[]): { total: number; soft: boolean; isBlackjack: boolean } {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    if (card.rank === 'A') {
      total += 11;
      aces += 1;
    } else if (card.rank === 'K' || card.rank === 'Q' || card.rank === 'J') {
      total += 10;
    } else {
      total += Number(card.rank);
    }
  }

  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }

  const isBlackjack = cards.length === 2 && total === 21;
  return { total, soft: aces > 0, isBlackjack };
}

export function resolveDealerAndPayout(hand: ActiveHand): {
  outcome: Exclude<HandOutcome, 'playing'>;
  payout: number;
  message: string;
  finalDealerCards: Card[];
} {
  const playerEval = evaluateCards(hand.playerCards);
  const dealerCards = [...hand.dealerCards];
  const deck = [...hand.deck];

  if (playerEval.total > 21) {
    return {
      outcome: 'player_bust',
      payout: 0,
      message: `Bust (${playerEval.total}). Dealer takes the hand.`,
      finalDealerCards: dealerCards,
    };
  }

  const initialDealerEval = evaluateCards(dealerCards);
  if (playerEval.isBlackjack && !hand.doubled) {
    if (initialDealerEval.isBlackjack) {
      return {
        outcome: 'push',
        payout: hand.bet,
        message: 'Both hit Blackjack — Push! Bet returned.',
        finalDealerCards: dealerCards,
      };
    }
    const payout = Math.floor(hand.bet * 2.5); // 3:2 payout (bet + 1.5x)
    return {
      outcome: 'blackjack',
      payout,
      message: `Blackjack! Paid 3:2 (+${payout - hand.bet} credits).`,
      finalDealerCards: dealerCards,
    };
  }

  if (initialDealerEval.isBlackjack) {
    return {
      outcome: 'dealer_win',
      payout: 0,
      message: 'Dealer has Blackjack.',
      finalDealerCards: dealerCards,
    };
  }

  // Dealer stands on all 17s
  let dealerEval = initialDealerEval;
  while (dealerEval.total < 17 && deck.length > 0) {
    dealerCards.push(deck.pop()!);
    dealerEval = evaluateCards(dealerCards);
  }

  if (dealerEval.total > 21) {
    return {
      outcome: 'dealer_bust',
      payout: hand.bet * 2,
      message: `Dealer busts with ${dealerEval.total}! You win +${hand.bet} credits.`,
      finalDealerCards: dealerCards,
    };
  }

  if (playerEval.total > dealerEval.total) {
    return {
      outcome: 'player_win',
      payout: hand.bet * 2,
      message: `You win ${playerEval.total} vs ${dealerEval.total} (+${hand.bet} credits).`,
      finalDealerCards: dealerCards,
    };
  }

  if (playerEval.total < dealerEval.total) {
    return {
      outcome: 'dealer_win',
      payout: 0,
      message: `Dealer wins ${dealerEval.total} vs ${playerEval.total}.`,
      finalDealerCards: dealerCards,
    };
  }

  return {
    outcome: 'push',
    payout: hand.bet,
    message: `Push at ${playerEval.total}. Bet returned.`,
    finalDealerCards: dealerCards,
  };
}

export function buildActiveHandView(hand: ActiveHand, playerBalance: number): HandView {
  const playerEval = evaluateCards(hand.playerCards);
  const upCard = hand.dealerCards[0];
  const upEval = evaluateCards([upCard]);

  return {
    bet: hand.bet,
    playerCards: hand.playerCards,
    playerTotal: playerEval.total,
    playerSoft: playerEval.soft,
    dealerCards: [upCard, { hidden: true }],
    dealerTotal: upEval.total,
    status: 'playing',
    payout: 0,
    netChange: -hand.bet,
    canDouble: hand.playerCards.length === 2 && !hand.doubled && playerBalance >= hand.bet,
    message: 'Hit, Stand, or Double Down.',
  };
}

export function buildResolvedHandView(
  hand: ActiveHand,
  outcome: Exclude<HandOutcome, 'playing'>,
  payout: number,
  message: string,
  finalDealerCards: Card[],
): HandView {
  const playerEval = evaluateCards(hand.playerCards);
  const dealerEval = evaluateCards(finalDealerCards);

  return {
    bet: hand.bet,
    playerCards: hand.playerCards,
    playerTotal: playerEval.total,
    playerSoft: playerEval.soft,
    dealerCards: finalDealerCards,
    dealerTotal: dealerEval.total,
    status: outcome,
    payout,
    netChange: payout - hand.bet,
    canDouble: false,
    message,
  };
}
