import type { TraceStep, ExecutionResult } from '../types/trace';
import './TracePanel.css';

interface Props {
  result: ExecutionResult | null;
  currentStepIndex: number;
  onStepClick: (index: number) => void;
}

const EVENT_ICONS: Record<string, string> = {
  line: '→',
  call: '↓',
  return: '↑',
  exception: '⚠',
  variable_update: '=',
  output: '▶',
  error: '✗',
  start: '●',
  end: '■',
};

const EVENT_COLORS: Record<string, string> = {
  line: '#6b7280',
  call: '#3b82f6',
  return: '#8b5cf6',
  exception: '#ef4444',
  variable_update: '#10b981',
  output: '#f59e0b',
  error: '#ef4444',
  start: '#22c55e',
  end: '#6b7280',
};

export function TracePanel({ result, currentStepIndex, onStepClick }: Props) {
  if (!result || result.steps.length === 0) {
    return (
      <div className="trace-panel">
        <div className="panel-header">Execution Trace</div>
        <div className="empty-msg">Run code to see trace</div>
      </div>
    );
  }

  return (
    <div className="trace-panel">
      <div className="panel-header">
        Execution Trace
        <span className="badge">{result.steps.length} steps</span>
      </div>
      <div className="trace-list">
        {result.steps.map((step: TraceStep, i: number) => {
          const icon = EVENT_ICONS[step.event_type] || '→';
          const color = EVENT_COLORS[step.event_type] || '#6b7280';
          const isActive = i === currentStepIndex;

          return (
            <div
              key={i}
              className={`trace-row ${isActive ? 'active' : ''}`}
              onClick={() => onStepClick(i)}
            >
              <div className="trace-step-num">{step.step}</div>
              <div className="trace-icon" style={{ color }}>
                {icon}
              </div>
              <div className="trace-content">
                {step.line && (
                  <span className="trace-line">L{step.line}</span>
                )}
                <span className="trace-desc">{step.description || step.event_type}</span>
                {step.output && (
                  <span className="trace-output">"{step.output.trim().slice(0, 40)}"</span>
                )}
                {step.error && (
                  <span className="trace-error">{step.error.slice(0, 60)}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

