import type { ExecutionResult, TraceStep } from '../types/trace';
import './OutputPanel.css';

interface Props {
  result: ExecutionResult | null;
  currentStep: TraceStep | null;
  error: string | null;
}

export function OutputPanel({ result, currentStep, error }: Props) {
  return (
    <div className="output-panel">
      <div className="panel-header">Output</div>

      {error && (
        <div className="error-block">
          <div className="error-title">❌ Connection Error</div>
          <div className="error-body">{error}</div>
        </div>
      )}

      {result?.compile_error && (
        <div className="error-block">
          <div className="error-title">❌ Compilation Error</div>
          <pre className="error-body">{result.compile_error}</pre>
        </div>
      )}

      {result?.status === 'timeout' && (
        <div className="error-block warning">
          <div className="error-title">⏱ Timeout</div>
          <div className="error-body">{result.error_message || 'Execution timed out'}</div>
        </div>
      )}

      {currentStep?.error && (
        <div className="error-block">
          <div className="error-title">⚠ Runtime Error</div>
          <div className="error-body">{currentStep.error}</div>
        </div>
      )}

      {(result?.error_message?.includes('EOFError') || currentStep?.error?.includes('EOFError')) && (
        <div className="error-block hint">
          <div className="error-title">💡 Standard Input Needed</div>
          <div className="error-body">
            The program attempted to read input via <code>input()</code> or <code>scanf()</code>, but Standard Input was empty.
            <br />
            Enter your input in the <b>Standard Input (stdin)</b> panel below the code editor and click <b>▶ Run</b> again.
          </div>
        </div>
      )}

      {result?.status === 'error' && result.error_message && !currentStep?.error && (
        <div className="error-block">
          <div className="error-title">❌ Runtime Error</div>
          <div className="error-body">{result.error_message}</div>
        </div>
      )}

      {result && !result.compile_error && (
        <div className="stdout-block">
          <div className="output-label">stdout</div>
          <pre className="stdout-content">
            {result.stdout || '(no output)'}
          </pre>
        </div>
      )}

      {result?.stderr && (
        <div className="stderr-block">
          <div className="output-label">stderr</div>
          <pre className="stderr-content">{result.stderr}</pre>
        </div>
      )}

      {!result && !error && (
        <div className="empty-msg">Run code to see output</div>
      )}
    </div>
  );
}

