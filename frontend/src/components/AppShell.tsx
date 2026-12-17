import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import type { AppMode } from '../types/auth';
import { BrandMark } from './BrandMark';
import { SegmentedControl, type SegmentOption } from './SegmentedControl';
import { ThemeToggle } from './ThemeToggle';
import { HelpDrawer } from './HelpDrawer';
import { ProfileMenu } from '../features/profile/ProfileMenu';

interface AppShellProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  onNavigateLanding: () => void;
  onOpenSettings: () => void;
  onSignedOut: () => void;
  children: React.ReactNode;
}

const MODE_OPTIONS: SegmentOption<AppMode>[] = [
  { value: 'c', label: 'C Visualizer' },
  { value: 'python', label: 'Python Visualizer' },
  { value: 'leetcode', label: 'LeetCode' },
];

export function AppShell({
  mode,
  onModeChange,
  onNavigateLanding,
  onOpenSettings,
  onSignedOut,
  children,
}: AppShellProps) {
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-canvas)' }}>
      <header
        style={{
          height: 54,
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
          padding: '0 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          position: 'sticky',
          top: 0,
          zIndex: 30,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <BrandMark onClick={onNavigateLanding} />
        </div>

        <nav aria-label="Workspace mode">
          <SegmentedControl
            options={MODE_OPTIONS}
            value={mode}
            onChange={onModeChange}
            ariaLabel="Select TraceLab workspace mode"
          />
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => setHelpOpen((o) => !o)}
            aria-expanded={helpOpen}
            aria-label="Toggle mode help"
            title="How to use this mode"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 34,
              borderRadius: 'var(--radius-sm)',
              border: `1px solid ${helpOpen ? 'var(--accent)' : 'var(--border-subtle)'}`,
              backgroundColor: helpOpen ? 'var(--accent-soft)' : 'var(--bg-surface)',
              color: helpOpen ? 'var(--accent)' : 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <HelpCircle size={16} />
          </button>
          <ThemeToggle />
          <ProfileMenu onOpenSettings={onOpenSettings} onSignedOut={onSignedOut} />
        </div>
      </header>

      <HelpDrawer mode={mode} open={helpOpen} onClose={() => setHelpOpen(false)} />

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>{children}</main>
    </div>
  );
}
