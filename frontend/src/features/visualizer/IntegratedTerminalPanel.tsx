import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Square,
  Trash2,
  Terminal as TerminalIcon,
  ClipboardPaste,
  Play,
} from 'lucide-react';
import type { TerminalEntry, TerminalStatus } from '../../types/workspace';

interface IntegratedTerminalPanelProps {
  status: TerminalStatus;
  entries: TerminalEntry[];
  pendingInput: { requestId: string; prompt?: string; sourceLine?: number } | null;
  onSubmitInput: (text: string) => void;
  onCancel: () => void;
  onClear: () => void;
  pasteInput: string;
  onPasteInputChange: (val: string) => void;
  onRunWithSavedInput: () => void;
}

const STATUS_META: Record<TerminalStatus, { label: string; color: string; bg: string }> = {
  idle: { label: 'Idle', color: 'var(--text-muted)', bg: 'var(--bg-subtle)' },
  starting: { label: 'Starting…', color: 'var(--accent)', bg: 'var(--accent-soft)' },
  running: { label: 'Running', color: 'var(--accent)', bg: 'var(--accent-soft)' },
  waiting_for_input: { label: 'Waiting for input', color: 'var(--warning)', bg: 'var(--warning-soft)' },
  finished: { label: 'Finished', color: 'var(--success)', bg: 'var(--success-soft)' },
  compilation_error: { label: 'Compile error', color: 'var(--error)', bg: 'var(--error-soft)' },
  runtime_error: { label: 'Runtime error', color: 'var(--error)', bg: 'var(--error-soft)' },
  timed_out: { label: 'Timed out', color: 'var(--warning)', bg: 'var(--warning-soft)' },
  cancelled: { label: 'Cancelled', color: 'var(--text-muted)', bg: 'var(--bg-subtle)' },
};

export function IntegratedTerminalPanel({
  status,
  entries,
  pendingInput,
  onSubmitInput,
  onCancel,
  onClear,
  pasteInput,
  onPasteInputChange,
  onRunWithSavedInput,
}: IntegratedTerminalPanelProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [pasteModeOpen, setPasteModeOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isRunning = status === 'starting' || status === 'running' || status === 'waiting_for_input';
  const isWaiting = status === 'waiting_for_input';

  // Auto-expand and focus input line when program requests input
  useEffect(() => {
    if (isWaiting) {
      setCollapsed(false);
      setPasteModeOpen(false);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isWaiting, pendingInput?.requestId]);

  // Auto-expand when a run starts
  useEffect(() => {
    if (status === 'starting' || status === 'running') {
      setCollapsed(false);
    }
  }, [status]);

  // Auto-scroll to bottom unless user scrolled up
  useEffect(() => {
    if (!autoScroll || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [entries, isWaiting, autoScroll]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    setAutoScroll(atBottom);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isWaiting) return;
    onSubmitInput(inputValue);
    setInputValue('');
  };

  const meta = STATUS_META[status];

  return (
    <section
      aria-label="Integrated terminal"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: `1px solid ${isWaiting ? 'var(--warning)' : 'var(--border-subtle)'}`,
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}
    >
      {/* Terminal Header */}
      <div
        style={{
          padding: '6px 10px',
          backgroundColor: 'var(--bg-subtle)',
          borderBottom: collapsed ? 'none' : '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--text-primary)',
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            <TerminalIcon size={13} style={{ color: 'var(--text-secondary)' }} />
            <span>Terminal</span>
          </button>

          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: '1px 8px',
              borderRadius: 999,
              color: meta.color,
              backgroundColor: meta.bg,
            }}
          >
            {meta.label}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={() => {
              setCollapsed(false);
              setPasteModeOpen((p) => !p);
            }}
            title="Optional: paste bulk test input before running"
            style={{
              height: 24,
              padding: '0 8px',
              borderRadius: 4,
              border: `1px solid ${pasteModeOpen ? 'var(--accent)' : 'var(--border-subtle)'}`,
              backgroundColor: pasteModeOpen ? 'var(--accent-soft)' : 'var(--bg-surface)',
              color: pasteModeOpen ? 'var(--accent)' : 'var(--text-secondary)',
              fontSize: 11.5,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: 'pointer',
            }}
          >
            <ClipboardPaste size={12} />
            <span>Paste test input</span>
          </button>

          {isRunning && (
            <button
              type="button"
              onClick={onCancel}
              title="Stop running process"
              style={{
                height: 24,
                padding: '0 8px',
                borderRadius: 4,
                border: '1px solid var(--error)',
                backgroundColor: 'var(--error-soft)',
                color: 'var(--error)',
                fontSize: 11.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                cursor: 'pointer',
              }}
            >
              <Square size={10} fill="currentColor" />
              <span>Stop</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClear}
            title="Clear terminal output"
            aria-label="Clear terminal"
            style={{
              height: 24,
              width: 24,
              borderRadius: 4,
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Optional Bulk Paste Input Drawer */}
          {pasteModeOpen && (
            <div
              style={{
                padding: 10,
                borderBottom: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                <span style={{ color: 'var(--text-secondary)' }}>
                  Optional convenience mode: paste all test input lines before running.
                </span>
                <button
                  type="button"
                  onClick={onRunWithSavedInput}
                  disabled={isRunning}
                  style={{
                    height: 26,
                    padding: '0 10px',
                    borderRadius: 4,
                    border: 'none',
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                    fontSize: 12,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: isRunning ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Play size={11} />
                  <span>Run with saved input</span>
                </button>
              </div>
              <textarea
                value={pasteInput}
                onChange={(e) => onPasteInputChange(e.target.value)}
                rows={3}
                placeholder={'10\n20'}
                className="mono"
                style={{
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: 4,
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-editor)',
                  color: 'var(--text-primary)',
                  fontSize: 12,
                  resize: 'vertical',
                }}
              />
            </div>
          )}

          {/* Terminal Output Stream */}
          <div
            ref={scrollRef}
            onScroll={handleScroll}
            className="mono"
            style={{
              height: 185,
              overflowY: 'auto',
              padding: '10px 12px',
              backgroundColor: 'var(--bg-editor)',
              fontSize: 12.5,
              lineHeight: 1.55,
            }}
          >
            {entries.length === 0 ? (
              <div style={{ color: 'var(--text-muted)' }}>
                Run a program to open the integrated terminal.
              </div>
            ) : (
              <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                {entries.map((entry) => {
                  const color =
                    entry.kind === 'error' || entry.kind === 'stderr'
                      ? 'var(--error)'
                      : entry.kind === 'input'
                        ? 'var(--success)'
                        : entry.kind === 'system'
                          ? 'var(--text-muted)'
                          : 'var(--text-primary)';

                  return (
                    <span
                      key={entry.id}
                      style={{
                        color,
                        fontWeight: entry.kind === 'input' ? 600 : 400,
                      }}
                    >
                      {entry.text}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Inline Terminal Input Line */}
            {isWaiting && (
              <form
                onSubmit={handleSubmit}
                style={{
                  marginTop: 6,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '4px 8px',
                  borderRadius: 4,
                  backgroundColor: 'var(--warning-soft)',
                  border: '1px solid var(--warning)',
                }}
              >
                <span style={{ color: 'var(--warning)', fontWeight: 700, fontSize: 12 }}>&gt;</span>
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Program is waiting for input — type value and press Enter"
                  aria-label="Program terminal input"
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: 'var(--text-primary)',
                    fontFamily: 'inherit',
                    fontSize: 12.5,
                  }}
                />
                <button
                  type="submit"
                  style={{
                    padding: '2px 8px',
                    borderRadius: 4,
                    border: 'none',
                    backgroundColor: 'var(--warning)',
                    color: '#ffffff',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Enter
                </button>
              </form>
            )}
          </div>
        </>
      )}
    </section>
  );
}
