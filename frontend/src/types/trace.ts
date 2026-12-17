export type Language = 'python' | 'c';

export type EventType =
  | 'line'
  | 'call'
  | 'return'
  | 'exception'
  | 'variable_update'
  | 'output'
  | 'error'
  | 'start'
  | 'end';

export type ExecutionStatus = 'success' | 'error' | 'timeout' | 'compile_error';

export type VariableState = 'uninitialized' | 'assigned' | 'changed' | 'out_of_scope';

export interface VariableInfo {
  name: string;
  type_name: string;
  value: string;
  is_array: boolean;
  elements?: string[];
  state?: VariableState;
}

export interface CallFrame {
  function_name: string;
  line: number;
  filename: string;
}

export interface TraceStep {
  step: number;
  line?: number;
  event_type: EventType;
  variables: Record<string, VariableInfo>;
  call_stack: CallFrame[];
  output: string;
  error?: string;
  function_name?: string;
  return_value?: string;
  description: string;
}

export interface ExecutionResult {
  language: Language;
  status: ExecutionStatus;
  stdout: string;
  stderr: string;
  exit_code?: number;
  steps: TraceStep[];
  total_steps: number;
  compile_error?: string;
  error_message?: string;
  error_line?: number;
  error_column?: number;
}

export interface ExecuteRequest {
  language: Language;
  code: string;
  stdin: string;
  timeout: number;
}
