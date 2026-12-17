import { ChevronDown, ChevronRight, Terminal, AlertTriangle } from 'lucide-react';
import type { ExecutionResult, Language } from '../../types/trace';

interface ProgramInputDrawerProps {
  language: Language;
  stdin: string;
  onChange: (stdin: string) => void;
  open: boolean;
  onToggle: () => void;
  promptReason: string | null;
  lastRunStdin: string | null;
  result: ExecutionResult | null;
}

export function ProgramInputDrawer({
  language,
  stdin,
  onChange,
  open,
  onToggle,
  promptReason,
  lastRunStdin,
  result,
}: ProgramInputDrawerProps) {
  const currentLines = stdin === '' ? 0 : stdin.split('\n').length;
  const ranLines = lastRunStdin === null || lastRunStdin === '' ? 0 : lastRunStdin.split('\n').length;

  const combinedErr = `${result?.error_message ?? ''} ${result?.stderr ?? ''}`.toLowerCase();
  const hasInputError =
    result?.status === 'error' &&
    (combinedErr.includes('eoferror') ||
      combinedErr.includes('eof when reading') ||
      combinedErr.includes('scanf'));

  return (
    <section
      aria-label="Program input"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: `1px solid ${promptReason || hasInputError ? 'var(--warning)' : 'var(--border-subtle)'}`,
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        style={{
          width: '100%',
          padding: '8px 12px',
          backgroundColor: 'var(--bg-subtle)',
          border: 'none',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          color: 'var(--text-primary)',
          fontSize: 12.5,
          fontWeight: 600,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          <Terminal size={14} style={{ color: 'var(--text-secondary)' }} />
          <span>Program Input (stdin)</span>
        </span>
        <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--text-muted)' }}>
          {currentLines === 0 ? 'Empty' : `${currentLines} line${currentLines === 1 ? '' : 's'} queued`}
        </span>
      </button>

      {open && (
        <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {promptReason && (
            <div
              role="status"
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--warning-soft)',
                border: '1px solid var(--warning)',
                color: 'var(--warning)',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <AlertTriangle size={15} style={{ flexShrink: 0 }} />
              <span>{promptReason}</span>
            </div>
          )}

          {hasInputError && (
            <div
              role="alert"
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--error-soft)',
                border: '1px solid var(--error)',
                color: 'var(--error)',
                fontSize: 12.5,
              }}
            >
              {language === 'python'
                ? 'EOFError: The program called input() more times than the number of lines supplied below. Add one value per line and click Run again.'
                : 'Input error: scanf/input did not receive the expected values. Check the lines below and run again.'}
            </div>
          )}

          <textarea
            aria-label="Standard input lines"
            value={stdin}
            onChange={(e) => onChange(e.target.value)}
            rows={4}
            placeholder={'Enter one input value per line...\nExample:\n42\nHello'}
            className="mono"
            style={{
              width: '100%',
              padding: '8px 10px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-strong)',
              backgroundColor: 'var(--bg-editor)',
              color: 'var(--text-primary)',
              fontSize: 12.5,
              lineHeight: 1.5,
              resize: 'vertical',
            }}
          />

          {result && lastRunStdin !== null && (
            <div
              style={{
                padding: '7px 10px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--bg-subtle)',
                fontSize: 12,
                color: 'var(--text-secondary)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 600 }}>
                  {result.status === 'compile_error'
                    ? 'Program did not run (compilation failed).'
                    : `Supplied to last run: ${ranLines} line${ranLines === 1 ? '' : 's'}`}
                </span>
                {result.status === 'error' && hasInputError && (
                  <span style={{ color: 'var(--error)', fontWeight: 600 }}>Input insufficient</span>
                )}
              </div>
              {lastRunStdin !== '' && result.status !== 'compile_error' && (
                <pre
                  className="mono"
                  style={{
                    margin: 0,
                    fontSize: 11.5,
                    color: 'var(--text-primary)',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {lastRunStdin}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
