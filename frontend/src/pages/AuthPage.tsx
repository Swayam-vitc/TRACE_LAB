import React, { useState } from 'react';
import { ArrowLeft, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { LeetCodeVerifyInput } from '../features/leetcode/LeetCodeVerifyInput';

type AuthMode = 'login' | 'signup' | 'forgot-password';

interface AuthPageProps {
  initialMode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onBackToLanding: () => void;
  onAuthenticated: () => void;
}

export function AuthPage({
  initialMode,
  onModeChange,
  onBackToLanding,
  onAuthenticated,
}: AuthPageProps) {
  const { signIn, signUp, sendPasswordReset, configured } = useAuth();

  // Shared state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [leetcodeUsername, setLeetcodeUsername] = useState('');
  const [leetcodeVerified, setLeetcodeVerified] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setError(null);
    setInfoMessage(null);
    onModeChange(next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password);
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username.trim())) {
      setError('TraceLab username must be 3–30 characters (letters, numbers, _, ., -).');
      return;
    }
    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (leetcodeUsername.trim() && !leetcodeVerified) {
      setError('Please click Verify for your LeetCode username, or clear the field to skip.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp({
        fullName,
        username,
        email,
        password,
        leetcodeUsername: leetcodeUsername.trim() || null,
        leetcodeVerified,
      });

      if (result.needsEmailConfirmation) {
        setInfoMessage(
          'Account created. Check your inbox to confirm your email address, then sign in.'
        );
      } else {
        onAuthenticated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim()) {
      setError('Enter the email address associated with your account.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setInfoMessage('Password reset instructions have been sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: 38,
    padding: '0 12px',
    borderRadius: 'var(--radius-sm)',
    border: '1px solid var(--border-strong)',
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--text-primary)',
    fontSize: 13.5,
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-canvas)' }}>
      <header
        style={{
          height: 56,
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <BrandMark onClick={onBackToLanding} />
          <button
            type="button"
            onClick={onBackToLanding}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
        </div>
        <ThemeToggle />
      </header>

      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 16px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: initialMode === 'signup' ? 480 : 400,
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: 28,
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          {!configured && (
            <div
              role="alert"
              style={{
                marginBottom: 16,
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--warning-soft)',
                border: '1px solid var(--warning)',
                color: 'var(--warning)',
                fontSize: 12.5,
              }}
            >
              Supabase environment variables (<code>VITE_SUPABASE_URL</code>,{' '}
              <code>VITE_SUPABASE_ANON_KEY</code>) are not configured.
            </div>
          )}

          <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
            {initialMode === 'login' && 'Sign in to TraceLab'}
            {initialMode === 'signup' && 'Create your TraceLab account'}
            {initialMode === 'forgot-password' && 'Reset your password'}
          </h1>
          <p style={{ margin: '0 0 22px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
            {initialMode === 'login' && 'Continue to your C, Python, and LeetCode workspace.'}
            {initialMode === 'signup' && 'Set up your learner profile for step-by-step execution tracing.'}
            {initialMode === 'forgot-password' && 'Enter your email and we will send a recovery link.'}
          </p>

          {error && (
            <div
              role="alert"
              style={{
                marginBottom: 16,
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--error-soft)',
                border: '1px solid var(--error)',
                color: 'var(--error)',
                fontSize: 13,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              style={{
                marginBottom: 16,
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--success-soft)',
                border: '1px solid var(--success)',
                color: 'var(--success)',
                fontSize: 13,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{infoMessage}</span>
            </div>
          )}

          {initialMode === 'login' && (
            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label htmlFor="login-email" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  style={inputStyle}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <label htmlFor="login-password" style={{ fontSize: 13, fontWeight: 500 }}>
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('forgot-password')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent)',
                      fontSize: 12.5,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  style={inputStyle}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !configured}
                style={{
                  marginTop: 6,
                  height: 40,
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: submitting ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                {submitting && <Loader2 size={15} />}
                <span>{submitting ? 'Signing in…' : 'Sign in'}</span>
              </button>

              <div style={{ marginTop: 8, textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
                New to TraceLab?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent)',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Create account
                </button>
              </div>
            </form>
          )}

          {initialMode === 'signup' && (
            <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label htmlFor="signup-fullname" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                    Full name
                  </label>
                  <input
                    id="signup-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="signup-username" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                    TraceLab username
                  </label>
                  <input
                    id="signup-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="aarav_cs"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-email" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                  Email
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  style={inputStyle}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label htmlFor="signup-password" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                    Password
                  </label>
                  <input
                    id="signup-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="signup-confirm" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                    Confirm password
                  </label>
                  <input
                    id="signup-confirm"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div
                style={{
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <LeetCodeVerifyInput
                  value={leetcodeUsername}
                  onChange={setLeetcodeUsername}
                  verified={leetcodeVerified}
                  onVerifiedChange={(v) => setLeetcodeVerified(v)}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !configured}
                style={{
                  marginTop: 4,
                  height: 40,
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: submitting ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                {submitting && <Loader2 size={15} />}
                <span>{submitting ? 'Creating account…' : 'Create account'}</span>
              </button>

              <div style={{ marginTop: 4, textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent)',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Sign in
                </button>
              </div>
            </form>
          )}

          {initialMode === 'forgot-password' && (
            <form onSubmit={handleForgotPassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label htmlFor="reset-email" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                  Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                  style={inputStyle}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !configured}
                style={{
                  height: 40,
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: submitting ? 'wait' : 'pointer',
                }}
              >
                {submitting ? 'Sending link…' : 'Send reset link'}
              </button>

              <div style={{ textAlign: 'center', fontSize: 13 }}>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent)',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Back to sign in
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
