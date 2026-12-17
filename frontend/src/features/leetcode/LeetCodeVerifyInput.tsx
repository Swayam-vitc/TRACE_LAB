import { useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { verifyLeetCodeUsername } from '../../lib/api/leetcode';
import type { LeetCodeProfileData, LeetCodeVerifyStatus } from '../../types/leetcode';

interface LeetCodeVerifyInputProps {
  value: string;
  onChange: (value: string) => void;
  verified: boolean;
  onVerifiedChange: (verified: boolean, profile: LeetCodeProfileData | null) => void;
  label?: string;
  optional?: boolean;
}

export function LeetCodeVerifyInput({
  value,
  onChange,
  verified,
  onVerifiedChange,
  label = 'LeetCode username',
  optional = true,
}: LeetCodeVerifyInputProps) {
  const [status, setStatus] = useState<LeetCodeVerifyStatus>(verified ? 'verified' : 'idle');
  const [message, setMessage] = useState<string>('');
  const [profilePreview, setProfilePreview] = useState<LeetCodeProfileData | null>(null);
  const [isMock, setIsMock] = useState(false);

  const handleInputChange = (next: string) => {
    onChange(next);
    if (verified || status !== 'idle') {
      setStatus('idle');
      setMessage('');
      setProfilePreview(null);
      onVerifiedChange(false, null);
    }
  };

  const handleVerify = async () => {
    const trimmed = value.trim();
    if (!trimmed) {
      setStatus('invalid_username');
      setMessage('Enter a LeetCode username before verifying.');
      onVerifiedChange(false, null);
      return;
    }

    setStatus('checking');
    setMessage('Checking public LeetCode profile…');
    const res = await verifyLeetCodeUsername(trimmed);
    setStatus(res.status);
    setMessage(res.message);
    setIsMock(res.is_mock);

    if (res.status === 'verified' && res.profile) {
      setProfilePreview(res.profile);
      onVerifiedChange(true, res.profile);
    } else {
      setProfilePreview(null);
      onVerifiedChange(false, null);
    }
  };

  const isError =
    status === 'not_found' ||
    status === 'invalid_username' ||
    status === 'rate_limited' ||
    status === 'network_error';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <label
          htmlFor="leetcode-username-input"
          style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}
        >
          {label}{' '}
          {optional && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span>}
        </label>
        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Public profile only · No password</span>
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <input
          id="leetcode-username-input"
          type="text"
          value={value}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="e.g. neal_wu"
          autoComplete="off"
          style={{
            flex: 1,
            height: 38,
            padding: '0 12px',
            borderRadius: 'var(--radius-sm)',
            border: `1px solid ${
              status === 'verified'
                ? 'var(--success)'
                : isError
                  ? 'var(--error)'
                  : 'var(--border-strong)'
            }`,
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            fontSize: 13.5,
          }}
        />
        <button
          type="button"
          onClick={handleVerify}
          disabled={status === 'checking' || !value.trim()}
          style={{
            height: 38,
            padding: '0 14px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-strong)',
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-primary)',
            fontSize: 13,
            fontWeight: 500,
            cursor: status === 'checking' || !value.trim() ? 'not-allowed' : 'pointer',
            opacity: !value.trim() ? 0.6 : 1,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            whiteSpace: 'nowrap',
          }}
        >
          {status === 'checking' ? (
            <>
              <Loader2 size={14} className="spin" />
              <span>Checking…</span>
            </>
          ) : (
            <>
              <ShieldCheck size={14} />
              <span>Verify</span>
            </>
          )}
        </button>
      </div>

      {status === 'verified' && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 10px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--success-soft)',
            border: '1px solid var(--success)',
            fontSize: 12.5,
          }}
        >
          {profilePreview?.avatar_url ? (
            <img
              src={profilePreview.avatar_url}
              alt={`${profilePreview.username} avatar`}
              style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
            />
          ) : (
            <CheckCircle2 size={18} style={{ color: 'var(--success)', flexShrink: 0 }} />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, color: 'var(--success)' }}>
              Verified{isMock ? ' (Dev Fixture)' : ''}
              {profilePreview?.real_name ? ` · ${profilePreview.real_name}` : ''}
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
              @{profilePreview?.username || value.trim()}
              {typeof profilePreview?.total_solved === 'number'
                ? ` · ${profilePreview.total_solved} solved`
                : ''}
            </div>
          </div>
        </div>
      )}

      {isError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 10px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--error-soft)',
            border: '1px solid var(--error)',
            fontSize: 12.5,
            color: 'var(--error)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{message}</span>
          </div>
          {(status === 'network_error' || status === 'rate_limited') && (
            <button
              type="button"
              onClick={handleVerify}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 8px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--error)',
                backgroundColor: 'transparent',
                color: 'var(--error)',
                fontSize: 12,
                fontWeight: 500,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <RefreshCw size={12} />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
