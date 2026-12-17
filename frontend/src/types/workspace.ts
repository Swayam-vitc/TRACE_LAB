import type { Language, TraceStep } from './trace';

export interface Project {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceNode {
  id: string;
  project_id: string;
  parent_id: string | null;
  node_type: 'folder' | 'file';
  name: string;
  language: Language | null;
  created_at: string;
  updated_at: string;
}

export interface FileContentRecord {
  file_id: string;
  content: string;
  revision: number;
  updated_at: string;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

export type TerminalStatus =
  | 'idle'
  | 'starting'
  | 'running'
  | 'waiting_for_input'
  | 'finished'
  | 'compilation_error'
  | 'runtime_error'
  | 'timed_out'
  | 'cancelled';

export interface TerminalEntry {
  id: string;
  kind: 'stdout' | 'stderr' | 'prompt' | 'input' | 'system' | 'error';
  text: string;
}

export type RunEvent =
  | { type: 'session_started'; sessionId: string; language: Language; fileId: string }
  | { type: 'stdout'; text: string }
  | { type: 'stderr'; text: string }
  | { type: 'trace_step'; step: TraceStep }
  | { type: 'input_requested'; requestId: string; prompt?: string; sourceLine?: number }
  | { type: 'input_received'; requestId: string; text: string }
  | { type: 'diagnostic'; severity: 'error' | 'warning'; message: string; line?: number; column?: number }
  | { type: 'process_exited'; exitCode: number }
  | { type: 'process_cancelled' }
  | { type: 'process_timed_out'; timeoutSeconds: number };
