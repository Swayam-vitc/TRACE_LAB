import type { TraceStep, VariableInfo } from '../../types/trace';

interface VariableStatePanelProps {
  currentStep?: TraceStep;
  previousStep?: TraceStep;
}

interface DiffEntry {
  name: string;
  info: VariableInfo;
  status: 'new' | 'changed' | 'unchanged' | 'removed';
  previousValue?: string;
}

export function VariableStatePanel({ currentStep, previousStep }: VariableStatePanelProps) {
  const currentVars = currentStep?.variables ?? {};
  const prevVars = previousStep?.variables ?? {};

  const entries: DiffEntry[] = [];

  for (const [name, info] of Object.entries(currentVars)) {
    const prev = prevVars[name];
    if (info.state === 'uninitialized') {
      entries.push({ name, info, status: prev ? 'unchanged' : previousStep ? 'new' : 'unchanged' });
    } else if (!prev) {
      entries.push({ name, info, status: previousStep ? 'new' : 'unchanged' });
    } else if (prev.value !== info.value || prev.state === 'uninitialized') {
      entries.push({ name, info, status: 'changed', previousValue: prev.value });
    } else {
      entries.push({ name, info, status: 'unchanged' });
    }
  }

  if (previousStep) {
    for (const [name, prev] of Object.entries(prevVars)) {
      if (!currentVars[name]) {
        entries.push({ name, info: prev, status: 'removed' });
      }
    }
  }

  return (
    <section
      aria-label="Variable state"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        display: 'flex',
        flexDirection: 'column',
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
        <span>Variables</span>
        <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
          {Object.keys(currentVars).length} active
        </span>
      </div>

      <div style={{ padding: 10, maxHeight: 240, overflowY: 'auto' }}>
        {!currentStep ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '8px 4px' }}>
            Run code to inspect variable values at each step.
          </div>
        ) : entries.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '8px 4px' }}>
            No active variables in this scope.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {entries.map((item) => {
              const animClass =
                item.status === 'changed'
                  ? 'animate-value-flash'
                  : item.status === 'new'
                    ? 'animate-value-enter'
                    : '';

              return (
                <div
                  key={`${item.name}-${item.status}-${currentStep.step}`}
                  className={animClass}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '6px 9px',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${
                      item.status === 'changed'
                        ? 'var(--accent)'
                        : item.status === 'new'
                          ? 'var(--success)'
                          : 'var(--border-subtle)'
                    }`,
                    backgroundColor:
                      item.status === 'changed'
                        ? 'var(--accent-soft)'
                        : item.status === 'new'
                          ? 'var(--success-soft)'
                          : 'var(--bg-subtle)',
                    opacity: item.status === 'removed' ? 0.45 : 1,
                    transition: 'opacity var(--transition-fast)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    <span className="mono" style={{ fontWeight: 600, fontSize: 12.5, color: 'var(--text-primary)' }}>
                      {item.name}
                    </span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 10.5,
                        padding: '1px 5px',
                        borderRadius: 4,
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-muted)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {item.info.type_name}
                    </span>
                    {item.status === 'new' && (
                      <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--success)' }}>new</span>
                    )}
                    {item.status === 'removed' && (
                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>out of scope</span>
                    )}
                  </div>

                  <div
                    className="mono"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12.5,
                      textAlign: 'right',
                      wordBreak: 'break-all',
                    }}
                  >
                    {item.status === 'changed' && item.previousValue !== undefined && (
                      <span style={{ color: 'var(--text-muted)', textDecoration: 'line-through', fontSize: 11.5 }}>
                        {item.previousValue}
                      </span>
                    )}
                    <span
                      style={{
                        fontWeight: item.info.state === 'uninitialized' ? 400 : 600,
                        fontStyle: item.info.state === 'uninitialized' ? 'italic' : 'normal',
                        color:
                          item.info.state === 'uninitialized'
                            ? 'var(--text-muted)'
                            : item.status === 'changed'
                              ? 'var(--accent)'
                              : item.status === 'new'
                                ? 'var(--success)'
                                : 'var(--text-primary)',
                      }}
                    >
                      {item.info.value}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
