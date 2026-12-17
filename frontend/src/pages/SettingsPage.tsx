import React, { useState, useEffect } from 'react';
import { ArrowLeft, CheckCircle2, AlertCircle, Save } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import { useTheme } from '../app/ThemeContext';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';
import { LeetCodeVerifyInput } from '../features/leetcode/LeetCodeVerifyInput';
import type { ThemePreference } from '../types/auth';

interface SettingsPageProps {
  onBack: () => void;
}

export function SettingsPage({ onBack }: SettingsPageProps) {
  const { user, profile, saveProfile } = useAuth();
  const { theme, setTheme } = useTheme();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [leetcodeUsername, setLeetcodeUsername] = useState(profile?.leetcode_username ?? '');
  const [leetcodeVerified, setLeetcodeVerified] = useState(Boolean(profile?.leetcode_verified));
  const [themePref, setThemePref] = useState<ThemePreference>(profile?.theme_preference ?? theme);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setUsername(profile.username);
      setLeetcodeUsername(profile.leetcode_username ?? '');
      setLeetcodeVerified(profile.leetcode_verified);
      setThemePref(profile.theme_preference);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username.trim())) {
      setError('TraceLab username must be 3–30 characters (letters, numbers, _, ., -).');
      return;
    }

    if (leetcodeUsername.trim() && !leetcodeVerified) {
      setError('Verify your LeetCode username before saving, or clear it to unlink.');
      return;
    }

    setSaving(true);
    try {
      await saveProfile({
        full_name: fullName.trim(),
        username: username.trim(),
        leetcode_username: leetcodeUsername.trim() || null,
        leetcode_verified: leetcodeUsername.trim() ? leetcodeVerified : false,
        theme_preference: themePref,
      });
      setTheme(themePref);
      setSavedMsg('Profile settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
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
          height: 54,
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <BrandMark onClick={onBack} />
          <button
            type="button"
            onClick={onBack}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={14} />
            <span>Back to workspace</span>
          </button>
        </div>
        <ThemeToggle />
      </header>

      <main style={{ maxWidth: 640, width: '100%', margin: '32px auto', padding: '0 16px' }}>
        <div
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: 28,
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <h1 style={{ margin: '0 0 4px', fontSize: 19, fontWeight: 700 }}>Profile &amp; Settings</h1>
          <p style={{ margin: '0 0 22px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Manage your TraceLab account details, theme preference, and linked public LeetCode profile.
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
                alignItems: 'center',
                gap: 8,
              }}
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {savedMsg && (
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
                alignItems: 'center',
                gap: 8,
              }}
            >
              <CheckCircle2 size={16} />
              <span>{savedMsg}</span>
            </div>
          )}

          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                Email
              </label>
              <input
                type="email"
                value={user?.email ?? ''}
                disabled
                style={{ ...inputStyle, opacity: 0.65, cursor: 'not-allowed' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label htmlFor="settings-fullname" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                  Full name
                </label>
                <input
                  id="settings-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label htmlFor="settings-username" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                  TraceLab username
                </label>
                <input
                  id="settings-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label htmlFor="settings-theme" style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                Theme preference
              </label>
              <select
                id="settings-theme"
                value={themePref}
                onChange={(e) => setThemePref(e.target.value as ThemePreference)}
                style={inputStyle}
              >
                <option value="dark">Dark (Graphite)</option>
                <option value="light">Light (Clean Paper)</option>
              </select>
            </div>

            <div style={{ paddingTop: 12, borderTop: '1px solid var(--border-subtle)' }}>
              <LeetCodeVerifyInput
                value={leetcodeUsername}
                onChange={setLeetcodeUsername}
                verified={leetcodeVerified}
                onVerifiedChange={(v) => setLeetcodeVerified(v)}
                label="Linked LeetCode username"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 8 }}>
              <button
                type="button"
                onClick={onBack}
                style={{
                  height: 38,
                  padding: '0 16px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'transparent',
                  color: 'var(--text-primary)',
                  fontSize: 13.5,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  height: 38,
                  padding: '0 18px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                  fontSize: 13.5,
                  fontWeight: 600,
                  cursor: saving ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Save size={14} />
                <span>{saving ? 'Saving…' : 'Save changes'}</span>
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
