import type { ExecuteRequest, ExecutionResult } from '../../types/trace';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export class BackendConnectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackendConnectionError';
  }
}

export async function executeCode(request: ExecuteRequest): Promise<ExecutionResult> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
  } catch {
    throw new BackendConnectionError(
      `Cannot reach the TraceLab execution server at ${API_BASE}. Make sure the FastAPI backend is running.`
    );
  }

  if (!response.ok) {
    const errorText = await response.text();
    let detail = `Backend returned HTTP ${response.status}`;
    try {
      const json = JSON.parse(errorText);
      detail = json.detail || detail;
    } catch {
      if (errorText) detail = errorText;
    }
    throw new Error(detail);
  }

  return response.json() as Promise<ExecutionResult>;
}
