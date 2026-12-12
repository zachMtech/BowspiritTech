import type { Card } from './blackjack.js';

export type BaccaratBetSide = 'player' | 'banker' | 'tie';
export type BaccaratWinner = 'player' | 'banker' | 'tie';

export interface BaccaratProfileResponse {
  balance: number;
  peakBalance: number;
  outOfCredits: boolean;
  lastRefillAt: string | null;
  roundsPlayed: number;
  netCredits: number;
  error?: string;
}

export interface BaccaratDealResponse extends BaccaratProfileResponse {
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
}
