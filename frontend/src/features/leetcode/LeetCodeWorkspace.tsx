import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  Award,
  Clock,
  Lock,
  ExternalLink,
  AlertCircle,
  Loader2,
  Settings,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { fetchLeetCodeProfile } from '../../lib/api/leetcode';
import type { LeetCodeProfileData, LeetCodeVerifyResponse } from '../../types/leetcode';
import { LeetCodeVerifyInput } from './LeetCodeVerifyInput';
import { DifficultyChart } from './DifficultyChart';
import { SubmissionHeatmap } from './SubmissionHeatmap';

interface LeetCodeWorkspaceProps {
  onOpenSettings: () => void;
}

export function LeetCodeWorkspace({ onOpenSettings }: LeetCodeWorkspaceProps) {
  const { profile, saveProfile } = useAuth();

  // Connection form state (when no verified profile is linked)
  const [draftUsername, setDraftUsername] = useState(profile?.leetcode_username ?? '');
  const [draftVerified, setDraftVerified] = useState(false);
  const [draftProfile, setDraftProfile] = useState<LeetCodeProfileData | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  // Verified dashboard state
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashResponse, setDashResponse] = useState<LeetCodeVerifyResponse | null>(null);

  const isLinked = Boolean(profile?.leetcode_verified && profile?.leetcode_username);

  const loadDashboard = useCallback(async (uname: string) => {
    setLoadingDash(true);
    const res = await fetchLeetCodeProfile(uname);
    setDashResponse(res);
    setLoadingDash(false);
  }, []);

  useEffect(() => {
    if (isLinked && profile?.leetcode_username) {
      void loadDashboard(profile.leetcode_username);
    }
  }, [isLinked, profile?.leetcode_username, loadDashboard]);

  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftVerified || !draftUsername.trim()) return;
    setSavingLink(true);
    setLinkError(null);
    try {
      await saveProfile({
        leetcode_username: draftUsername.trim(),
        leetcode_verified: true,
      });
      if (draftProfile) {
        setDashResponse({
          status: 'verified',
          message: 'Verified',
          source: 'leetcode_graphql',
          is_mock: false,
          profile: draftProfile,
        });
      }
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Unable to save verified LeetCode profile.');
    } finally {
      setSavingLink(false);
    }
  };

  // 1. Setup / Connection Screen (when not verified)
  if (!isLinked) {
    return (
      <div style={{ maxWidth: 640, width: '100%', margin: '36px auto', padding: '0 16px' }}>
        <div
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: 28,
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 700 }}>
            Connect Your Public LeetCode Profile
          </h1>
          <p style={{ margin: '0 0 20px', fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Verify your public LeetCode handle to view your problem-solving distribution, submission
            activity, and earned badges inside TraceLab.
          </p>

          <form onSubmit={handleSaveConnection} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <LeetCodeVerifyInput
              value={draftUsername}
              onChange={setDraftUsername}
              verified={draftVerified}
              onVerifiedChange={(v, p) => {
                setDraftVerified(v);
                setDraftProfile(p);
              }}
              optional={false}
            />

            {linkError && (
              <div
                role="alert"
                style={{
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--error-soft)',
                  border: '1px solid var(--error)',
                  color: 'var(--error)',
                  fontSize: 13,
                }}
              >
                {linkError}
              </div>
            )}

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-subtle)',
                fontSize: 12.5,
                color: 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <Lock size={14} style={{ flexShrink: 0, marginTop: 2, color: 'var(--text-muted)' }} />
              <span>
                <strong>Privacy:</strong> TraceLab never asks for or stores your LeetCode password. Only
                publicly visible profile statistics are retrieved.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="submit"
                disabled={!draftVerified || savingLink}
                style={{
                  height: 38,
                  padding: '0 18px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                  fontWeight: 600,
                  fontSize: 13.5,
                  cursor: !draftVerified || savingLink ? 'not-allowed' : 'pointer',
                  opacity: !draftVerified ? 0.55 : 1,
                }}
              >
                {savingLink ? 'Saving…' : 'Save & Open Dashboard'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // 2. Verified Dashboard
  const lcProfile = dashResponse?.profile ?? null;
  const fetchFailed = dashResponse && dashResponse.status !== 'verified';

  return (
    <div style={{ maxWidth: 1160, width: '100%', margin: '24px auto', padding: '0 20px 40px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Profile Header */}
      <section
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {lcProfile?.avatar_url ? (
            <img
              src={lcProfile.avatar_url}
              alt={`${lcProfile.username} avatar`}
              style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border-subtle)' }}
            />
          ) : (
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 18,
              }}
            >
              {(profile?.leetcode_username ?? 'LC').slice(0, 2).toUpperCase()}
            </div>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                {lcProfile?.real_name || profile?.leetcode_username}
              </h1>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.5,
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: 999,
                  backgroundColor: 'var(--success-soft)',
                  color: 'var(--success)',
                }}
              >
                <CheckCircle2 size={12} />
                <span>Verified</span>
              </span>
              {dashResponse?.is_mock && (
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 999,
                    backgroundColor: 'var(--warning-soft)',
                    color: 'var(--warning)',
                  }}
                >
                  Development Fixture
                </span>
              )}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <span className="mono">@{profile?.leetcode_username}</span>
              {lcProfile?.ranking ? (
                <span>Global Rank: #{lcProfile.ranking.toLocaleString()}</span>
              ) : (
                <span>Global Rank: Unavailable</span>
              )}
              {typeof lcProfile?.reputation === 'number' && <span>Reputation: {lcProfile.reputation}</span>}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => profile?.leetcode_username && loadDashboard(profile.leetcode_username)}
            disabled={loadingDash}
            style={{
              height: 34,
              padding: '0 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-strong)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              fontSize: 13,
              fontWeight: 500,
              cursor: loadingDash ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {loadingDash ? <Loader2 size={14} /> : <RefreshCw size={14} />}
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            style={{
              height: 34,
              padding: '0 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
              fontSize: 13,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Settings size={14} />
            <span>Change handle</span>
          </button>
        </div>
      </section>

      {loadingDash && !lcProfile && (
        <div
          style={{
            padding: 32,
            textAlign: 'center',
            color: 'var(--text-secondary)',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          Loading public LeetCode statistics…
        </div>
      )}

      {fetchFailed && (
        <div
          role="alert"
          style={{
            padding: 16,
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--error-soft)',
            border: '1px solid var(--error)',
            color: 'var(--error)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5 }}>
            <AlertCircle size={18} />
            <span>{dashResponse.message}</span>
          </div>
          <button
            type="button"
            onClick={() => profile?.leetcode_username && loadDashboard(profile.leetcode_username)}
            style={{
              padding: '5px 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--error)',
              backgroundColor: 'transparent',
              color: 'var(--error)',
              fontWeight: 600,
              fontSize: 12.5,
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      )}

      {lcProfile && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 18 }}>
            <DifficultyChart profile={lcProfile} />

            {/* Topic / Skill Breakdown */}
            <section
              aria-label="Topic breakdown"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: 18,
              }}
            >
              <h2 style={{ margin: '0 0 12px', fontSize: 15, fontWeight: 600 }}>Topic Breakdown</h2>
              {lcProfile.topic_stats.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Data unavailable — no public topic statistics returned.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {lcProfile.topic_stats.slice(0, 6).map((t) => {
                    const max = lcProfile.topic_stats[0]?.problems_solved || 1;
                    return (
                      <div key={t.tag_name} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
                        <span style={{ width: 120, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.tag_name}
                        </span>
                        <div style={{ flex: 1, height: 7, borderRadius: 99, backgroundColor: 'var(--bg-subtle)', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.round((t.problems_solved / max) * 100)}%`,
                              height: '100%',
                              backgroundColor: 'var(--accent)',
                            }}
                          />
                        </div>
                        <span className="mono" style={{ width: 28, textAlign: 'right', fontWeight: 600 }}>
                          {t.problems_solved}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <SubmissionHeatmap
            calendar={lcProfile.submission_calendar}
            available={Boolean(lcProfile.data_availability.calendar)}
          />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
            {/* Recent Activity */}
            <section
              aria-label="Recent solved problems"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: 18,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Clock size={16} style={{ color: 'var(--accent)' }} />
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Recent Accepted Submissions</h2>
              </div>

              {lcProfile.recent_submissions.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  No recent public submissions available.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {lcProfile.recent_submissions.slice(0, 6).map((sub) => (
                    <div
                      key={sub.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-subtle)',
                        fontSize: 13,
                      }}
                    >
                      <a
                        href={`https://leetcode.com/problems/${sub.title_slug}/`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 500 }}
                      >
                        <span>{sub.title}</span>
                        <ExternalLink size={12} />
                      </a>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {sub.timestamp
                          ? new Date(Number(sub.timestamp) * 1000).toLocaleDateString()
                          : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Badges & Achievements */}
            <section
              aria-label="Badges and achievements"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: 18,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Award size={16} style={{ color: 'var(--accent)' }} />
                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Badges &amp; Achievements</h2>
              </div>

              {lcProfile.badges.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  No public badges earned or returned for this profile yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {lcProfile.badges.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--bg-subtle)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: 12.5,
                      }}
                    >
                      {b.icon && (
                        <img src={b.icon} alt="" style={{ width: 22, height: 22, objectFit: 'contain' }} />
                      )}
                      <div>
                        <div style={{ fontWeight: 600 }}>{b.display_name}</div>
                        {b.creation_date && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{b.creation_date}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Intentionally Deferred LeetCode Code Visualizer Card */}
      <section
        aria-label="LeetCode Code Visualizer Coming Soon"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px dashed var(--border-strong)',
          borderRadius: 'var(--radius-md)',
          padding: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ maxWidth: 680 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>LeetCode Code Visualizer</h2>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 999,
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              Coming soon
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Planned workflow: select a solved problem, load test cases, and step through your C or
            Python solution using TraceLab&apos;s execution tracer. Execution and solution tracing for
            LeetCode problems are not yet available in this release.
          </p>
        </div>
        <button
          type="button"
          disabled
          style={{
            height: 36,
            padding: '0 14px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-muted)',
            fontSize: 13,
            fontWeight: 500,
            cursor: 'not-allowed',
          }}
        >
          Coming soon
        </button>
      </section>
    </div>
  );
}
