import type { TraceStep } from '../types/trace';
import './VariablesPanel.css';

interface Props {
  step: TraceStep | null;
}

export function VariablesPanel({ step }: Props) {
  if (!step) {
    return (
      <div className="variables-panel empty">
        <div className="panel-header">Variables</div>
        <div className="empty-msg">Run code to see variables</div>
      </div>
    );
  }

  const vars = Object.values(step.variables);

  return (
    <div className="variables-panel">
      <div className="panel-header">
        Variables
        <span className="badge">{vars.length}</span>
      </div>
      {vars.length === 0 ? (
        <div className="empty-msg">No variables in scope</div>
      ) : (
        <div className="var-list">
          {vars.map(v => (
            <div key={v.name} className="var-row">
              <div className="var-info">
                <span className="var-name">{v.name}</span>
                <span className="var-type">{v.type_name}</span>
              </div>
              {v.is_array && v.elements ? (
                <div className="var-array">
                  <div className="var-value array-label">{v.value}</div>
                  <div className="array-elements">
                    {v.elements.map((el, i) => (
                      <span key={i} className="array-el">
                        <span className="array-idx">[{i}]</span>
                        <span className="array-val">{el}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="var-value">{v.value}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

