import { useState, useCallback, useRef, useEffect } from 'react';
import type { Language, TraceStep } from '../types/trace';
import type { RunEvent, TerminalEntry, TerminalStatus } from '../types/workspace';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const WS_URL = API_BASE.replace(/^http/, 'ws') + '/ws/execute';

export interface DiagnosticItem {
  severity: 'error' | 'warning';
  message: string;
  line?: number;
  column?: number;
}

export interface StartRunParams {
  language: Language;
  fileId: string;
  entryName: string;
  code: string;
  projectFiles?: Record<string, string>;
  initialStdin?: string;
}

let entrySeq = 0;
function nextEntryId(): string {
  entrySeq += 1;
  return `term-${entrySeq}`;
}

export function useLiveRunner() {
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<TerminalStatus>('idle');
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>([]);
  const [pendingInput, setPendingInput] = useState<{
    requestId: string;
    prompt?: string;
    sourceLine?: number;
  } | null>(null);
  const [steps, setSteps] = useState<TraceStep[]>([]);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [diagnostics, setDiagnostics] = useState<DiagnosticItem[]>([]);
  const [exitCode, setExitCode] = useState<number | null>(null);
  const followLiveRef = useRef(true);

  const appendEntry = useCallback((kind: TerminalEntry['kind'], text: string) => {
    setTerminalEntries((prev) => {
      // Coalesce consecutive stdout/stderr chunks for clean rendering
      if ((kind === 'stdout' || kind === 'stderr') && prev.length > 0 && prev[prev.length - 1].kind === kind) {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...updated[updated.length - 1],
          text: updated[updated.length - 1].text + text,
        };
        return updated;
      }
      return [...prev, { id: nextEntryId(), kind, text }];
    });
  }, []);

  const closeSocket = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  }, []);

  useEffect(() => closeSocket, [closeSocket]);

  const startRun = useCallback(
    (params: StartRunParams) => {
      closeSocket();
      followLiveRef.current = true;
      setStatus('starting');
      setPendingInput(null);
      setSteps([]);
      setCurrentStep(0);
      setIsPlaying(false);
      setDiagnostics([]);
      setExitCode(null);
      setTerminalEntries([
        { id: nextEntryId(), kind: 'system', text: `$ Run ${params.entryName}\n` },
      ]);

      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            language: params.language,
            fileId: params.fileId,
            entryName: params.entryName,
            code: params.code,
            projectFiles: params.projectFiles ?? {},
            initialStdin: params.initialStdin,
            timeout: 60,
          })
        );
      };

      ws.onmessage = (evt) => {
        let ev: RunEvent;
        try {
          ev = JSON.parse(evt.data) as RunEvent;
        } catch {
          return;
        }

        switch (ev.type) {
          case 'session_started':
            setStatus('running');
            break;

          case 'stdout':
            appendEntry('stdout', ev.text);
            break;

          case 'stderr':
            appendEntry('stderr', ev.text);
            break;

          case 'trace_step':
            setSteps((prev) => {
              const next = [...prev, ev.step];
              if (followLiveRef.current) {
                setCurrentStep(next.length - 1);
              }
              return next;
            });
            break;

          case 'input_requested':
            setStatus('waiting_for_input');
            setPendingInput({
              requestId: ev.requestId,
              prompt: ev.prompt,
              sourceLine: ev.sourceLine,
            });
            break;

          case 'input_received':
            setPendingInput(null);
            setStatus('running');
            appendEntry('input', `${ev.text}\n`);
            break;

          case 'diagnostic':
            setDiagnostics((prev) => [
              ...prev,
              {
                severity: ev.severity,
                message: ev.message,
                line: ev.line,
                column: ev.column,
              },
            ]);
            if (ev.severity === 'error') {
              appendEntry(
                'error',
                `${ev.line ? `Line ${ev.line}${ev.column ? `:${ev.column}` : ''}: ` : ''}${ev.message}\n`
              );
            }
            break;

          case 'process_exited':
            setPendingInput(null);
            setExitCode(ev.exitCode);
            if (ev.exitCode === 0) {
              setStatus('finished');
            } else {
              setStatus((cur) => (cur === 'compilation_error' ? 'compilation_error' : 'runtime_error'));
            }
            appendEntry('system', `\nProcess exited with code ${ev.exitCode}\n`);
            break;

          case 'process_cancelled':
            setPendingInput(null);
            setStatus('cancelled');
            appendEntry('system', '\nProcess cancelled by user.\n');
            break;

          case 'process_timed_out':
            setPendingInput(null);
            setStatus('timed_out');
            appendEntry('error', `\nProcess timed out after ${ev.timeoutSeconds}s.\n`);
            break;
        }
      };

      ws.onerror = () => {
        setPendingInput(null);
        setStatus('runtime_error');
        appendEntry(
          'error',
          `\nCannot connect to TraceLab execution WebSocket at ${WS_URL}. Ensure the FastAPI backend is running.\n`
        );
      };

      ws.onclose = () => {
        setStatus((cur) => (cur === 'starting' || cur === 'running' || cur === 'waiting_for_input' ? 'cancelled' : cur));
        setPendingInput(null);
      };
    },
    [appendEntry, closeSocket]
  );

  const submitStdin = useCallback(
    (text: string) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN || !pendingInput) return;
      ws.send(
        JSON.stringify({
          type: 'stdin',
          requestId: pendingInput.requestId,
          text,
        })
      );
    },
    [pendingInput]
  );

  const cancelRun = useCallback(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'cancel' }));
    }
  }, []);

  const clearTerminal = useCallback(() => {
    setTerminalEntries([]);
  }, []);

  const goToStep = useCallback((idx: number) => {
    followLiveRef.current = false;
    setSteps((s) => {
      const max = Math.max(0, s.length - 1);
      setCurrentStep(Math.max(0, Math.min(idx, max)));
      return s;
    });
  }, []);

  const nextStep = useCallback(() => {
    followLiveRef.current = false;
    setSteps((s) => {
      const max = Math.max(0, s.length - 1);
      setCurrentStep((c) => {
        if (c >= max) {
          setIsPlaying(false);
          return c;
        }
        return c + 1;
      });
      return s;
    });
  }, []);

  const prevStep = useCallback(() => {
    followLiveRef.current = false;
    setIsPlaying(false);
    setCurrentStep((c) => Math.max(0, c - 1));
  }, []);

  const restart = useCallback(() => {
    followLiveRef.current = false;
    setIsPlaying(false);
    setCurrentStep(0);
  }, []);

  const resetTrace = useCallback(() => {
    closeSocket();
    setStatus('idle');
    setTerminalEntries([]);
    setPendingInput(null);
    setSteps([]);
    setCurrentStep(0);
    setIsPlaying(false);
    setDiagnostics([]);
    setExitCode(null);
  }, [closeSocket]);

  const isRunning = status === 'starting' || status === 'running' || status === 'waiting_for_input';

  return {
    status,
    isRunning,
    terminalEntries,
    pendingInput,
    steps,
    currentStep,
    isPlaying,
    setIsPlaying,
    diagnostics,
    exitCode,
    startRun,
    submitStdin,
    cancelRun,
    clearTerminal,
    goToStep,
    nextStep,
    prevStep,
    restart,
    resetTrace,
  };
}
