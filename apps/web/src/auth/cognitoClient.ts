import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  GetUserCommand,
  GlobalSignOutCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider';

export type AuthMode = 'cognito' | 'preview';

export interface AuthUser {
  email: string;
  name: string;
  company?: string;
  emailVerified: boolean;
  signedInAt: string;
}

export interface SignUpInput {
  email: string;
  password: string;
  name: string;
  company?: string;
}

export interface SignUpResult {
  requiresConfirmation: boolean;
  previewCode?: string;
}

export interface EmailLookupResult {
  exists: boolean;
  confirmed: boolean;
}

const REGION = import.meta.env.VITE_AWS_REGION || 'us-east-1';
const USER_POOL_ID = import.meta.env.VITE_COGNITO_USER_POOL_ID?.trim() || '';
const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID?.trim() || '';
const AUTH_CHECK_URL = import.meta.env.VITE_AUTH_CHECK_URL?.trim() || '';

export const AUTH_MODE: AuthMode = USER_POOL_ID && CLIENT_ID ? 'cognito' : 'preview';

const cognitoClient =
  AUTH_MODE === 'cognito' ? new CognitoIdentityProviderClient({ region: REGION }) : null;

const SESSION_KEY = 'bowspirit_auth_session_v1';
const PREVIEW_USERS_KEY = 'bowspirit_preview_users_v1';

interface StoredCognitoSession {
  accessToken: string;
  idToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  user: AuthUser;
}

interface PreviewStoredUser {
  email: string;
  password: string;
  name: string;
  company?: string;
  verified: boolean;
  verificationCode: string;
  createdAt: string;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function generateSixDigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function loadPreviewUsers(): Record<string, PreviewStoredUser> {
  try {
    const raw = localStorage.getItem(PREVIEW_USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PreviewStoredUser>) : {};
  } catch {
    return {};
  }
}

function savePreviewUsers(users: Record<string, PreviewStoredUser>) {
  localStorage.setItem(PREVIEW_USERS_KEY, JSON.stringify(users));
}

function formatAuthError(err: unknown): Error {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: string }).name);
    const message = 'message' in err ? String((err as { message: string }).message) : '';

    switch (name) {
      case 'UsernameExistsException':
        return new Error('An account with that email already exists. Try signing in instead.');
      case 'UserNotConfirmedException':
        return new Error('USER_NOT_CONFIRMED');
      case 'CodeMismatchException':
        return new Error('That verification code does not match. Check your inbox and try again.');
      case 'ExpiredCodeException':
        return new Error('That verification code has expired. Request a new code below.');
      case 'NotAuthorizedException':
        return new Error('Incorrect email or password.');
      case 'InvalidPasswordException':
        return new Error(
          'Password must be at least 8 characters and include uppercase, lowercase, a number, and a symbol.',
        );
      case 'LimitExceededException':
        return new Error('Too many attempts. Please wait a moment before trying again.');
      default:
        return new Error(message || 'Authentication request failed.');
    }
  }
  return err instanceof Error ? err : new Error('Authentication request failed.');
}

export async function restoreSession(): Promise<AuthUser | null> {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as StoredCognitoSession;

    if (AUTH_MODE === 'cognito' && cognitoClient && stored.accessToken) {
      if (!stored.idToken) {
        // Legacy session from before JWT API auth — prompt clean re-login once
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      try {
        const res = await cognitoClient.send(
          new GetUserCommand({ AccessToken: stored.accessToken }),
        );
        const attrs = new Map(res.UserAttributes?.map((a) => [a.Name, a.Value]) ?? []);
        return {
          email: attrs.get('email') || stored.user.email,
          name: attrs.get('name') || stored.user.name,
          company: attrs.get('nickname') || stored.user.company,
          emailVerified: attrs.get('email_verified') === 'true',
          signedInAt: stored.user.signedInAt,
        };
      } catch {
        // Try refreshing via refreshToken before logging out
        const refreshed = await getValidIdToken();
        if (refreshed) {
          return stored.user;
        }
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
    }

    return stored.user;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export async function checkEmailAccount(emailRaw: string): Promise<EmailLookupResult> {
  const email = normalizeEmail(emailRaw);
  if (!email || !email.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }

  if (AUTH_MODE === 'cognito') {
    if (!AUTH_CHECK_URL) {
      // Fallback to Create Account if lookup URL is not configured
      return { exists: false, confirmed: false };
    }
    try {
      const res = await fetch(AUTH_CHECK_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        return { exists: false, confirmed: false };
      }
      const data = (await res.json()) as Partial<EmailLookupResult>;
      return {
        exists: Boolean(data.exists),
        confirmed: Boolean(data.confirmed),
      };
    } catch {
      return { exists: false, confirmed: false };
    }
  }

  const users = loadPreviewUsers();
  const record = users[email];
  if (!record) {
    return { exists: false, confirmed: false };
  }
  return { exists: true, confirmed: record.verified };
}

export async function signUpAccount(input: SignUpInput): Promise<SignUpResult> {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const company = input.company?.trim();

  if (!email || !email.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (input.password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  if (AUTH_MODE === 'cognito' && cognitoClient) {
    try {
      const attributes = [
        { Name: 'email', Value: email },
        { Name: 'name', Value: name || email.split('@')[0] },
      ];
      if (company) {
        attributes.push({ Name: 'nickname', Value: company });
      }

      const res = await cognitoClient.send(
        new SignUpCommand({
          ClientId: CLIENT_ID,
          Username: email,
          Password: input.password,
          UserAttributes: attributes,
        }),
      );

      return { requiresConfirmation: !res.UserConfirmed };
    } catch (err) {
      throw formatAuthError(err);
    }
  }

  // Local Preview Auth fallback (when Cognito env vars are not yet configured)
  const users = loadPreviewUsers();
  if (users[email]?.verified) {
    throw new Error('An account with that email already exists. Try signing in instead.');
  }

  const code = generateSixDigitCode();
  users[email] = {
    email,
    password: input.password,
    name: name || email.split('@')[0],
    company,
    verified: false,
    verificationCode: code,
    createdAt: new Date().toISOString(),
  };
  savePreviewUsers(users);

  return { requiresConfirmation: true, previewCode: code };
}

export async function confirmEmailCode(emailRaw: string, codeRaw: string): Promise<void> {
  const email = normalizeEmail(emailRaw);
  const code = codeRaw.trim();

  if (!code) {
    throw new Error('Enter the 6-digit verification code.');
  }

  if (AUTH_MODE === 'cognito' && cognitoClient) {
    try {
      await cognitoClient.send(
        new ConfirmSignUpCommand({
          ClientId: CLIENT_ID,
          Username: email,
          ConfirmationCode: code,
        }),
      );
      return;
    } catch (err) {
      throw formatAuthError(err);
    }
  }

  const users = loadPreviewUsers();
  const record = users[email];
  if (!record) {
    throw new Error('No pending signup found for that email.');
  }
  if (record.verificationCode !== code) {
    throw new Error('That verification code does not match. Check the preview code and try again.');
  }
  record.verified = true;
  savePreviewUsers(users);
}

export async function resendVerificationCode(emailRaw: string): Promise<{ previewCode?: string }> {
  const email = normalizeEmail(emailRaw);

  if (AUTH_MODE === 'cognito' && cognitoClient) {
    try {
      await cognitoClient.send(
        new ResendConfirmationCodeCommand({
          ClientId: CLIENT_ID,
          Username: email,
        }),
      );
      return {};
    } catch (err) {
      throw formatAuthError(err);
    }
  }

  const users = loadPreviewUsers();
  const record = users[email];
  if (!record) {
    throw new Error('No account found for that email. Please create an account first.');
  }
  const code = generateSixDigitCode();
  record.verificationCode = code;
  savePreviewUsers(users);
  return { previewCode: code };
}

export async function signInAccount(emailRaw: string, password: string): Promise<AuthUser> {
  const email = normalizeEmail(emailRaw);

  if (AUTH_MODE === 'cognito' && cognitoClient) {
    try {
      const authRes = await cognitoClient.send(
        new InitiateAuthCommand({
          AuthFlow: 'USER_PASSWORD_AUTH',
          ClientId: CLIENT_ID,
          AuthParameters: {
            USERNAME: email,
            PASSWORD: password,
          },
        }),
      );

      const accessToken = authRes.AuthenticationResult?.AccessToken;
      const idToken = authRes.AuthenticationResult?.IdToken;
      const refreshToken = authRes.AuthenticationResult?.RefreshToken;
      const expiresIn = authRes.AuthenticationResult?.ExpiresIn ?? 3600;
      if (!accessToken || !idToken) {
        throw new Error('Sign-in did not return an active session token.');
      }

      const userRes = await cognitoClient.send(new GetUserCommand({ AccessToken: accessToken }));
      const attrs = new Map(userRes.UserAttributes?.map((a) => [a.Name, a.Value]) ?? []);

      const user: AuthUser = {
        email: attrs.get('email') || email,
        name: attrs.get('name') || email.split('@')[0],
        company: attrs.get('nickname'),
        emailVerified: attrs.get('email_verified') === 'true',
        signedInAt: new Date().toISOString(),
      };

      const session: StoredCognitoSession = {
        accessToken,
        idToken,
        refreshToken,
        expiresAt: Date.now() + expiresIn * 1000,
        user,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return user;
    } catch (err) {
      throw formatAuthError(err);
    }
  }

  const users = loadPreviewUsers();
  const record = users[email];
  if (!record || record.password !== password) {
    throw new Error('Incorrect email or password.');
  }
  if (!record.verified) {
    throw new Error('USER_NOT_CONFIRMED');
  }

  const user: AuthUser = {
    email: record.email,
    name: record.name,
    company: record.company,
    emailVerified: true,
    signedInAt: new Date().toISOString(),
  };

  localStorage.setItem(SESSION_KEY, JSON.stringify({ accessToken: 'preview-token', user }));
  return user;
}

export async function getValidIdToken(): Promise<string | null> {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as StoredCognitoSession;

    if (AUTH_MODE !== 'cognito' || !cognitoClient) {
      return stored.idToken || 'preview-token';
    }

    // If token is still fresh (more than 2 minutes left), return it directly
    if (stored.idToken && stored.expiresAt && Date.now() < stored.expiresAt - 120_000) {
      return stored.idToken;
    }

    if (!stored.refreshToken) {
      return stored.idToken ?? null;
    }

    const refreshed = await cognitoClient.send(
      new InitiateAuthCommand({
        AuthFlow: 'REFRESH_TOKEN_AUTH',
        ClientId: CLIENT_ID,
        AuthParameters: {
          REFRESH_TOKEN: stored.refreshToken,
        },
      }),
    );

    const newAccess = refreshed.AuthenticationResult?.AccessToken;
    const newId = refreshed.AuthenticationResult?.IdToken;
    const expiresIn = refreshed.AuthenticationResult?.ExpiresIn ?? 3600;
    if (!newAccess || !newId) return null;

    const updated: StoredCognitoSession = {
      ...stored,
      accessToken: newAccess,
      idToken: newId,
      expiresAt: Date.now() + expiresIn * 1000,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
    return newId;
  } catch {
    return null;
  }
}

export async function signOutAccount(): Promise<void> {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (AUTH_MODE === 'cognito' && cognitoClient && raw) {
      const stored = JSON.parse(raw) as StoredCognitoSession;
      if (stored.accessToken) {
        await cognitoClient
          .send(new GlobalSignOutCommand({ AccessToken: stored.accessToken }))
          .catch(() => undefined);
      }
    }
  } finally {
    localStorage.removeItem(SESSION_KEY);
  }
}
