import { useEffect, useRef } from 'react';
import './StepControls.css';

interface Props {
  currentStep: number;
  totalSteps: number;
  isPlaying: boolean;
  onNext: () => void;
  onPrev: () => void;
  onPlay: () => void;
  onPause: () => void;
  onRestart: () => void;
  onGoToStep: (n: number) => void;
  disabled?: boolean;
}

export function StepControls({
  currentStep,
  totalSteps,
  isPlaying,
  onNext,
  onPrev,
  onPlay,
  onPause,
  onRestart,
  onGoToStep,
  disabled,
}: Props) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setInterval(onNext, 600);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isPlaying, onNext]);

  useEffect(() => {
    if (isPlaying && currentStep >= totalSteps - 1) {
      onPause();
    }
  }, [currentStep, totalSteps, isPlaying, onPause]);

  if (totalSteps === 0) return null;

  return (
    <div className="step-controls">
      <div className="step-info">
        Step {currentStep + 1} / {totalSteps}
      </div>
      <div className="step-buttons">
        <button
          className="ctrl-btn"
          onClick={onRestart}
          disabled={disabled || currentStep === 0}
          title="Restart"
        >
          ⏮
        </button>
        <button
          className="ctrl-btn"
          onClick={onPrev}
          disabled={disabled || currentStep === 0}
          title="Previous"
        >
          ◀
        </button>
        {isPlaying ? (
          <button
            className="ctrl-btn play-btn"
            onClick={onPause}
            disabled={disabled}
            title="Pause"
          >
            ⏸
          </button>
        ) : (
          <button
            className="ctrl-btn play-btn"
            onClick={onPlay}
            disabled={disabled || currentStep >= totalSteps - 1}
            title="Play"
          >
            ▶
          </button>
        )}
        <button
          className="ctrl-btn"
          onClick={onNext}
          disabled={disabled || currentStep >= totalSteps - 1}
          title="Next"
        >
          ▶
        </button>
        <button
          className="ctrl-btn"
          onClick={() => onGoToStep(totalSteps - 1)}
          disabled={disabled || currentStep >= totalSteps - 1}
          title="Go to end"
        >
          ⏭
        </button>
      </div>
      <input
        className="step-slider"
        type="range"
        min={0}
        max={Math.max(0, totalSteps - 1)}
        value={currentStep}
        onChange={e => onGoToStep(Number(e.target.value))}
        disabled={disabled}
      />
    </div>
  );
}

