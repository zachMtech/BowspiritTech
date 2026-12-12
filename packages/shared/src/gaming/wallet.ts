export const STARTING_CREDITS = 1000;

export interface GameEarningsSource {
  gameId: string;
  label: string;
  netCredits: number;
  detail: string;
}

export interface LeaderboardEntry {
  displayName: string;
  balance: number;
  handsWon: number;
  handsPlayed: number;
  peakBalance: number;
  /** Extensible per-game earnings breakdown (Blackjack, Cabinet Factory, future games...) */
  sources: GameEarningsSource[];
}

export interface UnifiedLeaderboardResponse {
  leaders: LeaderboardEntry[];
}

export interface GuestCarryover {
  balance?: number;
  handsPlayed?: number;
  handsWon?: number;
  peakBalance?: number;
}
