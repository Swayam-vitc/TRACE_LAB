import type { TraceStep } from '../types/trace';
import './CallStackPanel.css';

interface Props {
  step: TraceStep | null;
}

export function CallStackPanel({ step }: Props) {
  const frames = step?.call_stack ?? [];

  return (
    <div className="callstack-panel">
      <div className="panel-header">
        Call Stack
        <span className="badge">{frames.length}</span>
      </div>
      {frames.length === 0 ? (
        <div className="empty-msg">No active call stack</div>
      ) : (
        <div className="frame-list">
          {[...frames].reverse().map((frame, i) => (
            <div key={i} className={`frame-row ${i === 0 ? 'active' : ''}`}>
              <div className="frame-fn">{frame.function_name}</div>
              <div className="frame-loc">
                {frame.filename}:{frame.line}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

