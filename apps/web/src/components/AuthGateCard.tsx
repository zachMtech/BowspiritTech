import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';

type AuthStep = 'email' | 'signup' | 'verify' | 'signin';

interface AuthGateCardProps {
  initialStep?: 'email' | 'signup' | 'signin';
  title?: string;
  subtitle?: string;
  onAuthenticated?: () => void;
}

export function AuthGateCard({
  initialStep = 'email',
  title = 'Dive Deeper Into BowspiritTech',
  subtitle = 'Enter your email to continue. New visitors create an account with a quick 6-digit email code; returning visitors go straight to Sign In.',
  onAuthenticated,
}: AuthGateCardProps) {
  const { mode, checkEmail, signUp, confirmEmail, resendCode, signIn } = useAuth();
  const [step, setStep] = useState<AuthStep>(initialStep);

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewCode, setPreviewCode] = useState<string | null>(null);

  const resetMessages = () => {
    setError(null);
    setNotice(null);
  };

  const handleEmailContinue = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const normalized = email.trim().toLowerCase();
      setEmail(normalized);
      const status = await checkEmail(normalized);

      if (status.exists && status.confirmed) {
        setNotice(`Welcome back! Enter your password for ${normalized}.`);
        setStep('signin');
      } else if (status.exists && !status.confirmed) {
        setNotice(`Account found for ${normalized}, but your email isn't confirmed yet. Enter your 6-digit code below.`);
        setStep('verify');
      } else {
        setNotice(`New visitor — finish creating your account for ${normalized}.`);
        setStep('signup');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please enter a valid email address.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const result = await signUp({ email, password, name, company });
      if (result.requiresConfirmation) {
        setPreviewCode(result.previewCode ?? null);
        setNotice(
          mode === 'cognito'
            ? `Verification code sent to ${email.trim().toLowerCase()}. Enter the 6-digit code from your inbox.`
            : `Local preview verification code generated for ${email.trim().toLowerCase()}.`,
        );
        setStep('verify');
      } else {
        await signIn(email, password);
        onAuthenticated?.();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create account.';
      if (msg.toLowerCase().includes('already exists')) {
        setNotice(`Looks like ${email.trim().toLowerCase()} already has an account — sign in below.`);
        setStep('signin');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await confirmEmail(email, code);
      setPreviewCode(null);
      if (password) {
        await signIn(email, password);
        onAuthenticated?.();
      } else {
        setNotice('Email verified! Enter your password to unlock the Insider Lab.');
        setStep('signin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify code.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    resetMessages();
    setBusy(true);
    try {
      const res = await resendCode(email);
      setPreviewCode(res.previewCode ?? null);
      setNotice(
        mode === 'cognito'
          ? `A fresh 6-digit code was sent to ${email.trim().toLowerCase()}.`
          : 'Generated a fresh local preview verification code.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend code.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await signIn(email, password);
      onAuthenticated?.();
    } catch (err) {
      if (err instanceof Error && err.message === 'USER_NOT_CONFIRMED') {
        setNotice('Please confirm your email address before signing in.');
        setStep('verify');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in.');
      }
    } finally {
      setBusy(false);
    }
  };

  const changeEmail = () => {
    resetMessages();
    setPassword('');
    setCode('');
    setStep('email');
  };

  return (
    <div className="auth-card">
      <div className="auth-card-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <span className="badge badge-amber mono">
            <Lock size={12} />
            Email-Verified Access
          </span>
          <span className="badge badge-cyan mono">
            {mode === 'cognito' ? 'AWS Cognito Live' : 'Cognito-Ready Preview'}
          </span>
        </div>
        <h3>{title}</h3>
        <p className="card-summary">{subtitle}</p>
      </div>

      {error && (
        <div className="auth-banner auth-banner-error" role="alert">
          <ShieldAlert size={16} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="auth-banner auth-banner-success" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {step === 'email' && (
        <form onSubmit={handleEmailContinue} className="auth-form">
          <label className="field">
            <span>Work or Personal Email</span>
            <input
              type="email"
              name="username"
              required
              autoFocus
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </label>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <Mail size={16} />
            {busy ? 'Checking account…' : 'Continue with Email'}
            <ArrowRight size={15} />
          </button>

          <div className="verify-actions" style={{ justifyContent: 'center', gap: 16 }}>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                resetMessages();
                setStep('signup');
              }}
            >
              Create Account directly
            </button>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                resetMessages();
                setStep('signin');
              }}
            >
              Sign In directly
            </button>
          </div>
        </form>
      )}

      {step === 'signup' && (
        <form onSubmit={handleSignUp} className="auth-form">
          {email ? (
            <>
              <input
                type="email"
                name="username"
                autoComplete="username"
                value={email}
                readOnly
                tabIndex={-1}
                className="sr-only"
                aria-hidden="true"
              />
              <div className="email-chip mono">
                <span>{email}</span>
                <button type="button" className="link-btn" onClick={changeEmail}>
                  <ArrowLeft size={12} />
                  Change
                </button>
              </div>
            </>
          ) : (
            <label className="field">
              <span>Email Address (confirmation required)</span>
              <input
                type="email"
                name="username"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
              />
            </label>
          )}

          <div className="form-row-2">
            <label className="field">
              <span>Your Name</span>
              <input
                type="text"
                name="full_name"
                required
                autoFocus={Boolean(email)}
                placeholder="Jane Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </label>
            <label className="field">
              <span>Company / Role (optional)</span>
              <input
                type="text"
                name="company_role"
                placeholder="Acme Corp · Eng Manager"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
              />
            </label>
          </div>

          <label className="field">
            <span>Create Password</span>
            <input
              type="password"
              name="password"
              required
              minLength={8}
              placeholder="8+ chars (upper, lower, number, symbol)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </label>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <MailCheck size={16} />
            {busy ? 'Creating Account…' : 'Create Account & Send 6-Digit Code'}
          </button>

          <div className="verify-actions">
            <button type="button" className="link-btn" onClick={changeEmail}>
              <ArrowLeft size={12} />
              Use different email
            </button>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                resetMessages();
                setStep('signin');
              }}
            >
              Already registered? Sign In
            </button>
          </div>
        </form>
      )}

      {step === 'verify' && (
        <form onSubmit={handleVerify} className="auth-form">
          <div className="verify-header">
            <KeyRound size={18} color="var(--amber)" />
            <div>
              <strong>Confirm {email}</strong>
              <p className="card-summary" style={{ fontSize: '0.82rem' }}>
                Enter the 6-digit verification code from your inbox to unlock the page.
              </p>
            </div>
          </div>

          {previewCode && (
            <div className="preview-code-box mono">
              <span>LOCAL PREVIEW CODE:</span>
              <strong>{previewCode}</strong>
            </div>
          )}

          <label className="field">
            <span>6-Digit Verification Code</span>
            <input
              type="text"
              inputMode="numeric"
              required
              autoFocus
              maxLength={6}
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="mono"
              style={{ letterSpacing: '0.28em', fontSize: '1.1rem', textAlign: 'center' }}
            />
          </label>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <CheckCircle2 size={16} />
            {busy ? 'Verifying…' : 'Verify Email & Unlock'}
          </button>

          <div className="verify-actions">
            <button type="button" className="link-btn" onClick={handleResend} disabled={busy}>
              <RefreshCw size={13} />
              Resend code
            </button>
            <button type="button" className="link-btn" onClick={changeEmail}>
              Change email
            </button>
          </div>
        </form>
      )}

      {step === 'signin' && (
        <form onSubmit={handleSignIn} className="auth-form">
          {email ? (
            <>
              <input
                type="email"
                name="username"
                autoComplete="username"
                value={email}
                readOnly
                tabIndex={-1}
                className="sr-only"
                aria-hidden="true"
              />
              <div className="email-chip mono">
                <span>{email}</span>
                <button type="button" className="link-btn" onClick={changeEmail}>
                  <ArrowLeft size={12} />
                  Change
                </button>
              </div>
            </>
          ) : (
            <label className="field">
              <span>Email Address</span>
              <input
                type="email"
                name="username"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
              />
            </label>
          )}

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              name="password"
              required
              autoFocus={Boolean(email)}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            <KeyRound size={16} />
            {busy ? 'Signing In…' : 'Sign In & Unlock'}
          </button>

          <div className="verify-actions">
            <button type="button" className="link-btn" onClick={changeEmail}>
              <ArrowLeft size={12} />
              Use different email
            </button>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                resetMessages();
                setStep('signup');
              }}
            >
              Need an account? Create one
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
