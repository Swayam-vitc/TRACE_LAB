import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
} from 'lucide-react';
import type { TraceStep } from '../../types/trace';

interface ExecutionTimelineProps {
  steps: TraceStep[];
  currentStep: number;
  isPlaying: boolean;
  speedMs: number;
  onSpeedChange: (ms: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onGoToStep: (idx: number) => void;
}

const SPEEDS = [
  { label: '0.5x', ms: 1200 },
  { label: '1x', ms: 650 },
  { label: '2x', ms: 320 },
  { label: '4x', ms: 140 },
];

export function ExecutionTimeline({
  steps,
  currentStep,
  isPlaying,
  speedMs,
  onSpeedChange,
  onPrev,
  onNext,
  onTogglePlay,
  onRestart,
  onGoToStep,
}: ExecutionTimelineProps) {
  const total = steps.length;
  const active = steps[currentStep];
  const progressPct = total > 1 ? (currentStep / (total - 1)) * 100 : total === 1 ? 100 : 0;

  return (
    <section
      aria-label="Execution timeline"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        padding: '10px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        {/* Playback Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={onRestart}
            disabled={total === 0}
            title="Restart to step 1"
            aria-label="Restart trace"
            style={{
              width: 30,
              height: 30,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: total === 0 ? 'not-allowed' : 'pointer',
              opacity: total === 0 ? 0.5 : 1,
            }}
          >
            <RotateCcw size={13} />
          </button>

          <button
            type="button"
            onClick={onPrev}
            disabled={total === 0 || currentStep <= 0}
            title="Previous step"
            aria-label="Previous step"
            style={{
              width: 30,
              height: 30,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: total === 0 || currentStep <= 0 ? 'not-allowed' : 'pointer',
              opacity: total === 0 || currentStep <= 0 ? 0.5 : 1,
            }}
          >
            <SkipBack size={13} />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={total === 0}
            title={isPlaying ? 'Pause playback' : 'Play execution'}
            aria-label={isPlaying ? 'Pause playback' : 'Play execution'}
            style={{
              height: 30,
              padding: '0 12px',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
              fontSize: 12.5,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: total === 0 ? 'not-allowed' : 'pointer',
              opacity: total === 0 ? 0.5 : 1,
            }}
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={total === 0 || currentStep >= total - 1}
            title="Next step"
            aria-label="Next step"
            style={{
              width: 30,
              height: 30,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: total === 0 || currentStep >= total - 1 ? 'not-allowed' : 'pointer',
              opacity: total === 0 || currentStep >= total - 1 ? 0.5 : 1,
            }}
          >
            <SkipForward size={13} />
          </button>
        </div>

        {/* Step Status Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
          <span className="mono" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {total > 0 ? `Step ${currentStep + 1} / ${total}` : 'No trace'}
          </span>
          {active && (
            <>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 7px',
                  borderRadius: 999,
                  backgroundColor:
                    active.event_type === 'error' || active.event_type === 'exception'
                      ? 'var(--error-soft)'
                      : 'var(--accent-soft)',
                  color:
                    active.event_type === 'error' || active.event_type === 'exception'
                      ? 'var(--error)'
                      : 'var(--accent)',
                  textTransform: 'uppercase',
                }}
              >
                {active.event_type}
              </span>
              {active.line && (
                <span className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Line {active.line}
                </span>
              )}
            </>
          )}
        </div>

        {/* Playback Speed */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginRight: 2 }}>Speed</span>
          {SPEEDS.map((sp) => {
            const activeSp = speedMs === sp.ms;
            return (
              <button
                key={sp.label}
                type="button"
                onClick={() => onSpeedChange(sp.ms)}
                style={{
                  height: 24,
                  padding: '0 7px',
                  borderRadius: 4,
                  border: `1px solid ${activeSp ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  backgroundColor: activeSp ? 'var(--accent-soft)' : 'transparent',
                  color: activeSp ? 'var(--accent)' : 'var(--text-secondary)',
                  fontSize: 11.5,
                  fontWeight: activeSp ? 600 : 500,
                  cursor: 'pointer',
                }}
              >
                {sp.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrubbing Slider */}
      {total > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            type="range"
            aria-label="Scrub execution timeline"
            min={0}
            max={Math.max(0, total - 1)}
            value={currentStep}
            onChange={(e) => onGoToStep(Number(e.target.value))}
            style={{
              flex: 1,
              accentColor: 'var(--accent)',
              cursor: 'pointer',
              margin: 0,
            }}
          />
          <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', minWidth: 34, textAlign: 'right' }}>
            {Math.round(progressPct)}%
          </span>
        </div>
      )}
    </section>
  );
}
