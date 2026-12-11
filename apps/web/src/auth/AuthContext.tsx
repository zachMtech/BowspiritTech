import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  AUTH_MODE,
  checkEmailAccount,
  confirmEmailCode,
  getValidIdToken,
  resendVerificationCode,
  restoreSession,
  signInAccount,
  signOutAccount,
  signUpAccount,
  type AuthMode,
  type AuthUser,
  type EmailLookupResult,
  type SignUpInput,
  type SignUpResult,
} from './cognitoClient';

interface AuthContextValue {
  user: AuthUser | null;
  mode: AuthMode;
  loading: boolean;
  getIdToken: () => Promise<string | null>;
  checkEmail: (email: string) => Promise<EmailLookupResult>;
  signUp: (input: SignUpInput) => Promise<SignUpResult>;
  confirmEmail: (email: string, code: string) => Promise<void>;
  resendCode: (email: string) => Promise<{ previewCode?: string }>;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    restoreSession()
      .then((restored) => {
        if (active) setUser(restored);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const authenticated = await signInAccount(email, password);
    setUser(authenticated);
    return authenticated;
  };

  const signOut = async () => {
    await signOutAccount();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        mode: AUTH_MODE,
        loading,
        getIdToken: getValidIdToken,
        checkEmail: checkEmailAccount,
        signUp: signUpAccount,
        confirmEmail: confirmEmailCode,
        resendCode: resendVerificationCode,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
