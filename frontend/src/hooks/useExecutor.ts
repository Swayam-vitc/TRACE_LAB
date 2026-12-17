import { useState, useCallback } from 'react';
import type { ExecutionResult, Language } from '../types/trace';
import { executeCode, BackendConnectionError } from '../lib/api/executor';

interface ExecutorState {
  result: ExecutionResult | null;
  isLoading: boolean;
  error: string | null;
  isConnectionError: boolean;
  currentStep: number;
  isPlaying: boolean;
}

export function useExecutor() {
  const [state, setState] = useState<ExecutorState>({
    result: null,
    isLoading: false,
    error: null,
    isConnectionError: false,
    currentStep: 0,
    isPlaying: false,
  });

  const run = useCallback(async (language: Language, code: string, stdin: string) => {
    setState((s) => ({
      ...s,
      isLoading: true,
      error: null,
      isConnectionError: false,
      isPlaying: false,
      currentStep: 0,
    }));
    try {
      const result = await executeCode({ language, code, stdin, timeout: 10 });
      setState((s) => ({
        ...s,
        result,
        isLoading: false,
        currentStep: 0,
        error: null,
        isConnectionError: false,
      }));
      return result;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      const isConn = e instanceof BackendConnectionError;
      setState((s) => ({
        ...s,
        isLoading: false,
        error: msg,
        isConnectionError: isConn,
        result: null,
      }));
      return null;
    }
  }, []);

  const reset = useCallback(() => {
    setState({
      result: null,
      isLoading: false,
      error: null,
      isConnectionError: false,
      currentStep: 0,
      isPlaying: false,
    });
  }, []);

  const goToStep = useCallback((step: number) => {
    setState((s) => {
      if (!s.result) return s;
      const maxStep = Math.max(0, s.result.steps.length - 1);
      return { ...s, currentStep: Math.max(0, Math.min(step, maxStep)) };
    });
  }, []);

  const nextStep = useCallback(() => {
    setState((s) => {
      if (!s.result) return s;
      const maxStep = Math.max(0, s.result.steps.length - 1);
      if (s.currentStep >= maxStep) {
        return { ...s, isPlaying: false };
      }
      return { ...s, currentStep: s.currentStep + 1 };
    });
  }, []);

  const prevStep = useCallback(() => {
    setState((s) => ({ ...s, currentStep: Math.max(s.currentStep - 1, 0), isPlaying: false }));
  }, []);

  const setPlaying = useCallback((playing: boolean) => {
    setState((s) => ({ ...s, isPlaying: playing }));
  }, []);

  const restart = useCallback(() => {
    setState((s) => ({ ...s, currentStep: 0, isPlaying: false }));
  }, []);

  return { ...state, run, reset, goToStep, nextStep, prevStep, setPlaying, restart };
}
