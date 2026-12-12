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

export interface BlackjackProfileResponse {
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
