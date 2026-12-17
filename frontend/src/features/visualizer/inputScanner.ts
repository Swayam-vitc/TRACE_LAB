import type { Language } from '../../types/trace';

export interface InputScanResult {
  expectsInput: boolean;
  matchedCall: string | null;
}

const PYTHON_INPUT_RE = /\b(input|sys\.stdin\.read|sys\.stdin\.readline)\s*\(/;
const C_INPUT_RE = /\b(scanf|fgets|getchar|gets|getline)\s*\(/;

export function scanForExpectedInput(language: Language, code: string): InputScanResult {
  const regex = language === 'python' ? PYTHON_INPUT_RE : C_INPUT_RE;
  const match = regex.exec(code);
  if (!match) {
    return { expectsInput: false, matchedCall: null };
  }
  return { expectsInput: true, matchedCall: match[1] };
}
