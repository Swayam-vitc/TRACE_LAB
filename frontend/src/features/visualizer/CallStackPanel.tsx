import type { TraceStep } from '../../types/trace';

interface CallStackPanelProps {
  currentStep?: TraceStep;
}

export function CallStackPanel({ currentStep }: CallStackPanelProps) {
  const frames = currentStep?.call_stack ?? [];
  // Render top of stack first so learners see the active frame at the top
  const reversed = [...frames].reverse();

  return (
    <section
      aria-label="Call stack"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '8px 12px',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 12.5,
          fontWeight: 600,
        }}
      >
        <span>Call Stack</span>
        <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
          {frames.length} {frames.length === 1 ? 'frame' : 'frames'}
        </span>
      </div>

      <div style={{ padding: 10 }}>
        {!currentStep || reversed.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '6px 4px' }}>
            {currentStep ? 'No active stack frames.' : 'Active function frames appear here.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {reversed.map((frame, idx) => {
              const isActive = idx === 0;
              const isReturning = isActive && currentStep.event_type === 'return';

              return (
                <div
                  key={`${frame.function_name}-${frame.line}-${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="mono"
                      style={{
                        fontSize: 12.5,
                        fontWeight: isActive ? 700 : 500,
                        color: isActive ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    >
                      {frame.function_name}()
                    </span>
                    {isReturning && (
                      <span
                        className="mono"
                        style={{
                          fontSize: 11,
                          padding: '1px 6px',
                          borderRadius: 4,
                          backgroundColor: 'var(--success-soft)',
                          color: 'var(--success)',
                          fontWeight: 600,
                        }}
                      >
                        return {currentStep.return_value ?? ''}
                      </span>
                    )}
                  </div>
                  <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    line {frame.line}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
