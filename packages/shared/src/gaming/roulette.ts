export type RouletteColor = 'red' | 'black' | 'green';

export type RouletteBetType =
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'dozen1'
  | 'dozen2'
  | 'dozen3'
  | 'straight';

export interface RouletteBet {
  type: RouletteBetType;
  /** Required when type === 'straight' (0–36) */
  number?: number;
  amount: number;
}

export interface RouletteBetOutcome {
  bet: RouletteBet;
  won: boolean;
  payout: number;
  label: string;
}

export interface RouletteProfileResponse {
  balance: number;
  peakBalance: number;
  outOfCredits: boolean;
  lastRefillAt: string | null;
  spinsPlayed: number;
  netCredits: number;
  error?: string;
}

export interface RouletteSpinResponse extends RouletteProfileResponse {
  winningNumber: number;
  winningColor: RouletteColor;
  totalWager: number;
  totalPayout: number;
  netChange: number;
  betResults: RouletteBetOutcome[];
  message: string;
}
