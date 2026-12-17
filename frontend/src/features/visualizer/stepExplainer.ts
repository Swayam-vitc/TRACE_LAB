import type { TraceStep } from '../../types/trace';

export function buildDeterministicStepExplanation(
  current: TraceStep | undefined,
  previous: TraceStep | undefined
): string {
  if (!current) return 'Run the program to see step-by-step execution.';

  const linePrefix = current.line ? `Line ${current.line}` : 'Execution';

  if (current.event_type === 'error' || current.event_type === 'exception') {
    const errText = current.error || current.description || 'An error occurred';
    return `${linePrefix} stops due to an error: ${errText}`;
  }

  if (current.event_type === 'call') {
    const fn = current.function_name || 'function';
    return `${linePrefix} enters \`${fn}\`.`;
  }

  if (current.event_type === 'return') {
    const fn = current.function_name || 'function';
    if (current.return_value !== undefined && current.return_value !== null && current.return_value !== '') {
      return `\`${fn}\` returns ${current.return_value}.`;
    }
    return `\`${fn}\` returns to caller.`;
  }

  if (current.event_type === 'output') {
    return 'Program writes output to standard output.';
  }

  if (current.event_type === 'start') {
    return current.description || 'Program execution starts.';
  }

  if (current.event_type === 'end') {
    return current.description || 'Program execution finished.';
  }

  // Compare variable snapshots to describe concrete state transitions
  if (previous) {
    const changed: string[] = [];
    const added: string[] = [];

    for (const [name, info] of Object.entries(current.variables)) {
      const prevInfo = previous.variables[name];
      if (!prevInfo) {
        added.push(info.state === 'uninitialized' ? `${name} (not assigned)` : `${name} = ${info.value}`);
      } else if (prevInfo.state === 'uninitialized' && info.state !== 'uninitialized') {
        changed.push(`\`${name}\` from not assigned to ${info.value}`);
      } else if (prevInfo.value !== info.value) {
        changed.push(`\`${name}\` from ${prevInfo.value} to ${info.value}`);
      }
    }

    if (changed.length === 1) {
      return `${linePrefix} updates ${changed[0]}.`;
    }
    if (changed.length > 1) {
      return `${linePrefix} updates ${changed.slice(0, 2).join(' and ')}.`;
    }
    if (added.length === 1) {
      return `${linePrefix} initializes ${added[0]}.`;
    }
    if (added.length > 1) {
      return `${linePrefix} initializes ${added.slice(0, 2).join(', ')}.`;
    }
  }

  if (current.description && current.description.trim()) {
    return current.description;
  }

  return `${linePrefix} executes.`;
}
