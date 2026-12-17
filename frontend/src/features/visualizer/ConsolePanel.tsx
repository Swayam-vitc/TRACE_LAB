import { AlertCircle, CheckCircle2, Clock, ArrowUpRight, AlertTriangle } from 'lucide-react';
import type { TerminalStatus } from '../../types/workspace';
import type { DiagnosticItem } from '../../hooks/useLiveRunner';

interface ConsolePanelProps {
  status: TerminalStatus;
  diagnostics: DiagnosticItem[];
  exitCode: number | null;
  onJumpToError?: () => void;
}

export function ConsolePanel({
  status,
  diagnostics,
  exitCode,
  onJumpToError,
}: ConsolePanelProps) {
  const firstError = diagnostics.find((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');

  return (
    <section
      aria-label="Diagnostics"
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
        <span>Diagnostics</span>
        {status === 'finished' && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--success)' }}>
            <CheckCircle2 size={13} />
            <span>Exited cleanly (code {exitCode ?? 0})</span>
          </span>
        )}
        {(status === 'compilation_error' || status === 'runtime_error') && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--error)' }}>
            <AlertCircle size={13} />
            <span>{status === 'compilation_error' ? 'Compilation error' : 'Runtime error'}</span>
          </span>
        )}
        {status === 'timed_out' && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--warning)' }}>
            <Clock size={13} />
            <span>Timed out</span>
          </span>
        )}
      </div>

      <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {firstError && (
          <div
            role="alert"
            style={{
              padding: '9px 11px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--error-soft)',
              border: '1px solid var(--error)',
              color: 'var(--error)',
              fontSize: 12.5,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontWeight: 600 }}>
                Error
                {firstError.line ? ` (Line ${firstError.line}${firstError.column ? `:${firstError.column}` : ''})` : ''}
              </span>
              {firstError.line && onJumpToError && (
                <button
                  type="button"
                  onClick={onJumpToError}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '2px 8px',
                    borderRadius: 4,
                    border: '1px solid var(--error)',
                    backgroundColor: 'transparent',
                    color: 'var(--error)',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <span>Jump to error</span>
                  <ArrowUpRight size={12} />
                </button>
              )}
            </div>
            <div className="mono" style={{ fontSize: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              {firstError.message}
            </div>
          </div>
        )}

        {warnings.map((w, idx) => (
          <div
            key={idx}
            style={{
              padding: '7px 10px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--warning-soft)',
              border: '1px solid var(--warning)',
              color: 'var(--warning)',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <AlertTriangle size={14} style={{ flexShrink: 0 }} />
            <span className="mono">
              {w.line ? `Line ${w.line}: ` : ''}
              {w.message}
            </span>
          </div>
        ))}

        {diagnostics.length === 0 && (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '2px 2px' }}>
            {status === 'idle'
              ? 'Compiler and runtime diagnostics appear here.'
              : 'No errors or warnings.'}
          </div>
        )}
      </div>
    </section>
  );
}
