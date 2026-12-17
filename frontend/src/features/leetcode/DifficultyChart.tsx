import type { LeetCodeProfileData } from '../../types/leetcode';

interface DifficultyChartProps {
  profile: LeetCodeProfileData;
}

export function DifficultyChart({ profile }: DifficultyChartProps) {
  const total = profile.total_solved;
  const easy = profile.easy_solved;
  const medium = profile.medium_solved;
  const hard = profile.hard_solved;

  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const segments = [
    { label: 'Easy', count: easy, pct: pct(easy), color: 'var(--success)' },
    { label: 'Medium', count: medium, pct: pct(medium), color: 'var(--warning)' },
    { label: 'Hard', count: hard, pct: pct(hard), color: 'var(--error)' },
  ];

  return (
    <section
      aria-label="Difficulty distribution"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        padding: 18,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Problem-Solving Distribution</h2>
        <span className="mono" style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
          {total} solved
        </span>
      </div>

      {/* Segmented progress bar */}
      <div
        role="img"
        aria-label={`Easy ${easy}, Medium ${medium}, Hard ${hard} out of ${total} solved`}
        style={{
          height: 10,
          borderRadius: 99,
          backgroundColor: 'var(--bg-subtle)',
          overflow: 'hidden',
          display: 'flex',
          marginBottom: 16,
        }}
      >
        {total > 0 &&
          segments.map((seg) =>
            seg.count > 0 ? (
              <div
                key={seg.label}
                style={{
                  width: `${(seg.count / total) * 100}%`,
                  backgroundColor: seg.color,
                  transition: 'width 250ms ease',
                }}
              />
            ) : null
          )}
      </div>

      {/* Breakdown rows */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        {segments.map((seg) => (
          <div
            key={seg.label}
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: seg.color,
                }}
              />
              <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)' }}>
                {seg.label}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <span className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
                {seg.count}
              </span>
              <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {seg.pct}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
