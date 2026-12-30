export type TimeoutBoundary = 'authentication' | 'response_headers' | 'response_body';
const inherited = new WeakMap<object, RequestTimeoutError>();
export function timeoutEvidence(value: unknown): RequestTimeoutError | undefined {
  return value instanceof RequestTimeoutError ? value : value && typeof value === 'object' ? inherited.get(value) : undefined;
}
export function inheritTimeoutEvidence(value: unknown, target: object): void {
  const evidence = timeoutEvidence(value);
  if (evidence) inherited.set(target, evidence);
}

/** A local deadline is not a user cancellation or proof that the server rolled back. */
export class RequestTimeoutError extends Error {
  readonly name = 'TimeoutError';
  readonly abortSource = 'deadline';
  constructor(readonly timeoutMs: number, readonly boundary: TimeoutBoundary) {
    super('Request timed out');
  }
}
