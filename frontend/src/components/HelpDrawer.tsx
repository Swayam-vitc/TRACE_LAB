import { X } from 'lucide-react';
import type { AppMode } from '../types/auth';

interface HelpDrawerProps {
  mode: AppMode;
  open: boolean;
  onClose: () => void;
}

const MODE_HELP: Record<AppMode, { title: string; points: string[] }> = {
  c: {
    title: 'Using the C Visualizer',
    points: [
      'Write or load a C program using standard headers like <stdio.h>.',
      'If your code uses scanf, fgets, or getchar, open Program Input and enter one value per line.',
      'Press Run (or Ctrl/Cmd + Enter) to compile with GCC/Clang and record an instrumented trace.',
      'Step through the timeline to watch the active line, variable diffs, array cells, call stack, and stdout together.',
    ],
  },
  python: {
    title: 'Using the Python Visualizer',
    points: [
      'Write or select a Python template in the editor.',
      'Programs calling input() automatically prompt you for Program Input lines before execution.',
      'Press Run (or Ctrl/Cmd + Enter) to trace execution line-by-line via Python sys.settrace.',
      'Use Play, Next/Previous, or click any timeline step to inspect variable changes, lists, and function frames.',
    ],
  },
  leetcode: {
    title: 'About the LeetCode Workspace',
    points: [
      'Link your public LeetCode username to view verified profile stats, difficulty distribution, and submission activity.',
      'TraceLab only reads public profile data and never asks for your LeetCode password.',
      'LeetCode problem code execution and solution visualization are planned for a future release (marked Coming soon).',
    ],
  },
};

export function HelpDrawer({ mode, open, onClose }: HelpDrawerProps) {
  if (!open) return null;
  const info = MODE_HELP[mode];

  return (
    <aside
      aria-label="Mode help"
      style={{
        borderBottom: '1px solid var(--border-subtle)',
        backgroundColor: 'var(--bg-subtle)',
        padding: '12px 20px',
      }}
    >
      <div
        style={{
          maxWidth: 1400,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div>
          <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)', marginBottom: 6 }}>
            {info.title}
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '4px 20px',
              color: 'var(--text-secondary)',
              fontSize: 12.5,
            }}
          >
            {info.points.map((pt, idx) => (
              <li key={idx}>{pt}</li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close help"
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: 4,
            borderRadius: 'var(--radius-sm)',
          }}
        >
          <X size={16} />
        </button>
      </div>
    </aside>
  );
}
