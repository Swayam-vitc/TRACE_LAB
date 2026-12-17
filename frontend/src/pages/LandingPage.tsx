import { useState, useEffect } from 'react';
import { ArrowRight, Play, Pause, SkipBack, SkipForward, Terminal, Code2, BarChart3 } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { ThemeToggle } from '../components/ThemeToggle';

interface LandingPageProps {
  isAuthenticated: boolean;
  onCreateAccount: () => void;
  onLogin: () => void;
  onOpenWorkspace: () => void;
}

const DEMO_CODE = [
  'int arr[] = {3, 5, 2, 8};',
  'int sum = 0;',
  'for (int i = 0; i < 4; i++) {',
  '    sum += arr[i];',
  '}',
  'printf("Total = %d\\n", sum);',
];

const DEMO_STEPS = [
  { line: 2, i: '—', sum: '0', activeIdx: -1, output: '', note: 'Initialize sum = 0 before entering the loop.' },
  { line: 4, i: '0', sum: '3', activeIdx: 0, output: '', note: 'Iteration 0: sum becomes 0 + arr[0] = 3.' },
  { line: 4, i: '1', sum: '8', activeIdx: 1, output: '', note: 'Iteration 1: sum becomes 3 + arr[1] = 8.' },
  { line: 4, i: '2', sum: '10', activeIdx: 2, output: '', note: 'Iteration 2: sum becomes 8 + arr[2] = 10.' },
  { line: 4, i: '3', sum: '18', activeIdx: 3, output: '', note: 'Iteration 3: sum becomes 10 + arr[3] = 18.' },
  { line: 6, i: '4', sum: '18', activeIdx: -1, output: 'Total = 18', note: 'Loop ends. printf writes Total = 18 to stdout.' },
];

export function LandingPage({
  isAuthenticated,
  onCreateAccount,
  onLogin,
  onOpenWorkspace,
}: LandingPageProps) {
  const [stepIdx, setStepIdx] = useState(1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % DEMO_STEPS.length);
    }, 1200);
    return () => window.clearInterval(id);
  }, [playing]);

  const current = DEMO_STEPS[stepIdx];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-canvas)' }}>
      {/* Navigation */}
      <header
        style={{
          height: 60,
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
          padding: '0 24px',
        }}
      >
        <div
          style={{
            maxWidth: 1160,
            margin: '0 auto',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <BrandMark />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ThemeToggle />
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                style={{
                  height: 34,
                  padding: '0 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>Open Workspace</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onLogin}
                  style={{
                    height: 34,
                    padding: '0 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-strong)',
                    backgroundColor: 'transparent',
                    color: 'var(--text-primary)',
                    fontWeight: 500,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={onCreateAccount}
                  style={{
                    height: 34,
                    padding: '0 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: 'none',
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Create account
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero + Interactive Trace Demonstration */}
      <main style={{ flex: 1 }}>
        <section
          style={{
            maxWidth: 1160,
            margin: '0 auto',
            padding: '56px 24px 48px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: 40,
            alignItems: 'center',
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-block',
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: 'var(--accent)',
                marginBottom: 12,
              }}
            >
              Program Execution &amp; Conceptual Learning
            </div>
            <h1
              style={{
                margin: '0 0 16px',
                fontSize: 'clamp(28px, 4vw, 40px)',
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: '-0.03em',
                color: 'var(--text-primary)',
              }}
            >
              See what your code does, one step at a time.
            </h1>
            <p
              style={{
                margin: '0 0 28px',
                fontSize: 16,
                lineHeight: 1.6,
                color: 'var(--text-secondary)',
                maxWidth: 500,
              }}
            >
              TraceLab makes variables, loops, functions, and errors visible while C and Python
              programs run.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <button
                type="button"
                onClick={isAuthenticated ? onOpenWorkspace : onCreateAccount}
                style={{
                  height: 42,
                  padding: '0 20px',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span>{isAuthenticated ? 'Open Workspace' : 'Create account'}</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={isAuthenticated ? onOpenWorkspace : onLogin}
                style={{
                  height: 42,
                  padding: '0 20px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontWeight: 500,
                  fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                Try TraceLab
              </button>
            </div>
          </div>

          {/* Engineered Interactive Trace Preview */}
          <div
            aria-label="Interactive execution trace demonstration"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-md)',
              overflow: 'hidden',
            }}
          >
            {/* Preview Top Bar */}
            <div
              style={{
                padding: '10px 14px',
                borderBottom: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12,
              }}
            >
              <span className="mono" style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                loop_sum.c · Step {stepIdx + 1}/{DEMO_STEPS.length}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((s) => Math.max(0, s - 1));
                  }}
                  aria-label="Previous demo step"
                  style={{
                    width: 26,
                    height: 26,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 4,
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <SkipBack size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? 'Pause demo' : 'Play demo'}
                  style={{
                    width: 26,
                    height: 26,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 4,
                    border: 'none',
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                    cursor: 'pointer',
                  }}
                >
                  {playing ? <Pause size={12} /> : <Play size={12} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIdx((s) => Math.min(DEMO_STEPS.length - 1, s + 1));
                  }}
                  aria-label="Next demo step"
                  style={{
                    width: 26,
                    height: 26,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 4,
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                  }}
                >
                  <SkipForward size={12} />
                </button>
              </div>
            </div>

            {/* Code + State Split */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', borderBottom: '1px solid var(--border-subtle)' }}>
              <div
                className="mono"
                style={{
                  padding: '12px 0',
                  backgroundColor: 'var(--bg-editor)',
                  borderRight: '1px solid var(--border-subtle)',
                  fontSize: 12.5,
                  lineHeight: 1.7,
                }}
              >
                {DEMO_CODE.map((line, idx) => {
                  const lineNo = idx + 1;
                  const active = current.line === lineNo;
                  return (
                    <div
                      key={lineNo}
                      style={{
                        display: 'flex',
                        padding: '0 12px',
                        backgroundColor: active ? 'var(--active-line-bg)' : 'transparent',
                        borderLeft: active ? '3px solid var(--active-line-border)' : '3px solid transparent',
                        transition: 'background-color var(--transition-fast)',
                      }}
                    >
                      <span style={{ width: 24, color: 'var(--text-muted)', userSelect: 'none' }}>{lineNo}</span>
                      <span style={{ color: 'var(--text-primary)', whiteSpace: 'pre' }}>{line}</span>
                    </div>
                  );
                })}
              </div>

              <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5 }}>
                <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                  Variables
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', borderRadius: 4, backgroundColor: 'var(--bg-subtle)' }}>
                  <span className="mono">i</span>
                  <span className="mono" style={{ fontWeight: 600, color: 'var(--accent)' }}>{current.i}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', borderRadius: 4, backgroundColor: 'var(--bg-subtle)' }}>
                  <span className="mono">sum</span>
                  <span className="mono" style={{ fontWeight: 600, color: 'var(--success)' }}>{current.sum}</span>
                </div>

                <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)', marginTop: 2 }}>
                  arr[4]
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                  {[3, 5, 2, 8].map((val, idx) => {
                    const hit = current.activeIdx === idx;
                    return (
                      <div
                        key={idx}
                        className="mono"
                        style={{
                          textAlign: 'center',
                          padding: '4px 0',
                          borderRadius: 4,
                          border: `1px solid ${hit ? 'var(--accent)' : 'var(--border-subtle)'}`,
                          backgroundColor: hit ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                          fontWeight: hit ? 700 : 500,
                          transition: 'all var(--transition-fast)',
                        }}
                      >
                        {val}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Step Explanation & Timeline Bar */}
            <div style={{ padding: '10px 14px', fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <div style={{ marginBottom: 8 }}>{current.note}</div>
              <div style={{ display: 'flex', gap: 4 }}>
                {DEMO_STEPS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setStepIdx(idx);
                    }}
                    aria-label={`Jump to step ${idx + 1}`}
                    style={{
                      flex: 1,
                      height: 5,
                      borderRadius: 99,
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      backgroundColor: idx <= stepIdx ? 'var(--accent)' : 'var(--border-subtle)',
                      transition: 'background-color var(--transition-fast)',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Three Capability Sections */}
        <section
          style={{
            borderTop: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
            padding: '48px 24px',
          }}
        >
          <div
            style={{
              maxWidth: 1160,
              margin: '0 auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 32,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: 'var(--accent)' }}>
                <Terminal size={18} />
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
                  C Execution Tracing
                </h2>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                Compiles with GCC or Clang, captures real compiler diagnostics, and instruments loops,
                arrays, and function calls into step-by-step snapshots with full stdin support.
              </p>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: 'var(--accent)' }}>
                <Code2 size={18} />
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
                  Python Execution Tracing
                </h2>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                Uses Python&apos;s real <code className="mono">sys.settrace</code> hook in an isolated
                subprocess to record line transitions, local variables, lists, call frames, and exceptions.
              </p>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: 'var(--accent)' }}>
                <BarChart3 size={18} />
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
                  LeetCode Learning Profile
                </h2>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                Verifies your public LeetCode handle without passwords and presents your solved
                difficulty distribution, submission activity calendar, and topic breakdown.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: '1px solid var(--border-subtle)',
          padding: '20px 24px',
          fontSize: 12.5,
          color: 'var(--text-muted)',
        }}
      >
        <div
          style={{
            maxWidth: 1160,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span>
            TraceLab: An Interactive Environment for Program Execution Visualization and Conceptual Learning
          </span>
          <span>Semester 5 Mini-Project · Computer Engineering Department</span>
        </div>
      </footer>
    </div>
  );
}
