import type { TraceStep } from '../../types/trace';

interface ArrayVisualizerProps {
  currentStep?: TraceStep;
  previousStep?: TraceStep;
}

const MAX_RENDERED_CELLS = 32;

export function ArrayVisualizer({ currentStep, previousStep }: ArrayVisualizerProps) {
  const arrays = Object.values(currentStep?.variables ?? {}).filter(
    (v) => v.is_array && Array.isArray(v.elements)
  );

  return (
    <section
      aria-label="Array and list visualizer"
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
        <span>Arrays &amp; Lists</span>
        <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
          {arrays.length} {arrays.length === 1 ? 'collection' : 'collections'}
        </span>
      </div>

      <div style={{ padding: 10 }}>
        {arrays.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '6px 4px' }}>
            {currentStep
              ? 'No arrays, lists, or tuples in the current frame.'
              : 'Indexed collections appear here during execution.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {arrays.map((arr) => {
              const elements = arr.elements ?? [];
              const prevElements = previousStep?.variables[arr.name]?.elements ?? [];
              const visible = elements.slice(0, MAX_RENDERED_CELLS);
              const truncated = elements.length - visible.length;

              return (
                <div key={arr.name}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {arr.name}
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {arr.type_name}[{elements.length}]
                    </span>
                  </div>

                  {elements.length === 0 ? (
                    <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      [ ] (empty)
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 5, overflowX: 'auto', paddingBottom: 4 }}>
                      {visible.map((el, idx) => {
                        const changed = prevElements[idx] !== undefined && prevElements[idx] !== el;
                        const added = prevElements.length > 0 && idx >= prevElements.length;
                        const highlighted = changed || added;

                        return (
                          <div
                            key={`${idx}-${el}`}
                            className={highlighted ? 'animate-value-flash' : ''}
                            style={{
                              minWidth: 44,
                              borderRadius: 'var(--radius-sm)',
                              border: `1px solid ${highlighted ? 'var(--accent)' : 'var(--border-subtle)'}`,
                              backgroundColor: highlighted ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                              textAlign: 'center',
                              overflow: 'hidden',
                              flexShrink: 0,
                              transition: 'border-color var(--transition-fast), background-color var(--transition-fast)',
                            }}
                          >
                            <div
                              className="mono"
                              style={{
                                fontSize: 10,
                                padding: '2px 4px',
                                borderBottom: '1px solid var(--border-subtle)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              {idx}
                            </div>
                            <div
                              className="mono"
                              style={{
                                fontSize: 12.5,
                                fontWeight: 600,
                                padding: '5px 7px',
                                color: highlighted ? 'var(--accent)' : 'var(--text-primary)',
                              }}
                            >
                              {el}
                            </div>
                          </div>
                        );
                      })}
                      {truncated > 0 && (
                        <div
                          className="mono"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            padding: '0 10px',
                            fontSize: 11.5,
                            color: 'var(--text-muted)',
                            border: '1px dashed var(--border-strong)',
                            borderRadius: 'var(--radius-sm)',
                            flexShrink: 0,
                          }}
                        >
                          +{truncated} more
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
