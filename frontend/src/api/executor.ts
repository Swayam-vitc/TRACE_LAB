import type { ExecuteRequest, ExecutionResult } from '../types/trace';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export async function executeCode(request: ExecuteRequest): Promise<ExecutionResult> {
  const response = await fetch(`${API_BASE}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const errorText = await response.text();
    let detail = `HTTP ${response.status}`;
    try {
      const json = JSON.parse(errorText);
      detail = json.detail || detail;
    } catch {
      detail = errorText || detail;
    }
    throw new Error(detail);
  }

  return response.json() as Promise<ExecutionResult>;
}

