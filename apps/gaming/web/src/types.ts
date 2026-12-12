export interface GamingUser {
  email: string;
  name: string;
}

export interface GamingSession {
  user: GamingUser | null;
  apiBaseUrl: string;
  getIdToken: () => Promise<string | null>;
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

export interface GameModuleProps {
  session: GamingSession;
  onSelectGame?: (gameId: string) => void;
}
