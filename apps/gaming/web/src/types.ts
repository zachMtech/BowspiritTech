export interface GamingUser {
  email: string;
  name: string;
}

export interface GamingSession {
  user: GamingUser | null;
  apiBaseUrl: string;
  getIdToken: () => Promise<string | null>;
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
  onOpenFeedback?: (category?: string) => void;
}

export interface GameModuleProps {
  session: GamingSession;
  onSelectGame?: (gameId: string) => void;
  /** Called by games whenever the player's shared wallet changes so the hub leaderboard refreshes */
  onWalletChanged?: () => void;
  /** Hides any embedded leaderboard when rendered inside GamingHub (which renders the single unified one) */
  hideLeaderboard?: boolean;
}
