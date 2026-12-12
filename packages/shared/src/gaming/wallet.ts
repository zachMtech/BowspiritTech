export const STARTING_CREDITS = 1000;

export interface LeaderboardEntry {
  displayName: string;
  balance: number;
  handsWon: number;
  handsPlayed: number;
  peakBalance: number;
}

export interface GuestCarryover {
  balance?: number;
  handsPlayed?: number;
  handsWon?: number;
  peakBalance?: number;
}
