import { useMemo, useState } from 'react';

interface SubmissionHeatmapProps {
  calendar: Record<string, number>;
  available: boolean;
}

interface DayCell {
  dateKey: string;
  label: string;
  count: number;
}

export function SubmissionHeatmap({ calendar, available }: SubmissionHeatmapProps) {
  const [hovered, setHovered] = useState<DayCell | null>(null);

  const { weeks, totalRecent } = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const [tsStr, count] of Object.entries(calendar)) {
      const ts = Number(tsStr);
      if (!Number.isFinite(ts)) continue;
      const d = new Date(ts * 1000);
      const key = d.toISOString().slice(0, 10);
      byDay.set(key, (byDay.get(key) ?? 0) + Number(count || 0));
    }

    const totalDays = 20 * 7; // Last 20 weeks
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const cells: DayCell[] = [];
    let sum = 0;
    for (let offset = totalDays - 1; offset >= 0; offset--) {
      const d = new Date(today);
      d.setUTCDate(today.getUTCDate() - offset);
      const key = d.toISOString().slice(0, 10);
      const count = byDay.get(key) ?? 0;
      sum += count;
      cells.push({
        dateKey: key,
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
        count,
      });
    }

    const cols: DayCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      cols.push(cells.slice(i, i + 7));
    }

    return { weeks: cols, totalRecent: sum };
  }, [calendar]);

  const cellColor = (count: number) => {
    if (count === 0) return 'var(--bg-subtle)';
    if (count === 1) return 'rgba(67, 83, 232, 0.30)';
    if (count <= 3) return 'rgba(67, 83, 232, 0.55)';
    if (count <= 6) return 'rgba(67, 83, 232, 0.80)';
    return 'var(--accent)';
  };

  return (
    <section
      aria-label="Submission activity heatmap"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        padding: 18,
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Submission Activity (Last 20 Weeks)</h2>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {hovered
              ? `${hovered.label}: ${hovered.count} submission${hovered.count === 1 ? '' : 's'}`
              : available
                ? `${totalRecent} submissions recorded in this window`
                : 'Calendar data unavailable from public source'}
          </div>
        </div>

        {available && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
            <span>Less</span>
            {[0, 1, 2, 4, 7].map((lvl) => (
              <span
                key={lvl}
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 2,
                  backgroundColor: cellColor(lvl),
                  border: '1px solid var(--border-subtle)',
                }}
              />
            ))}
            <span>More</span>
          </div>
        )}
      </div>

      {!available ? (
        <div
          style={{
            padding: '20px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-muted)',
            fontSize: 13,
            textAlign: 'center',
          }}
        >
          Data unavailable — LeetCode did not return a public submission calendar for this profile.
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 4 }}>
          {weeks.map((week, wIdx) => (
            <div key={wIdx} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {week.map((day) => (
                <button
                  key={day.dateKey}
                  type="button"
                  onMouseEnter={() => setHovered(day)}
                  onFocus={() => setHovered(day)}
                  onMouseLeave={() => setHovered(null)}
                  aria-label={`${day.label}: ${day.count} submissions`}
                  title={`${day.label}: ${day.count} submissions`}
                  style={{
                    width: 12,
                    height: 12,
                    padding: 0,
                    borderRadius: 2,
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: cellColor(day.count),
                    cursor: 'default',
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
