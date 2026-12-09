import { ContentValidationError } from './contentFilter';

type Failure = { code?: unknown; status?: unknown; message?: unknown };

/** Only an explicit rejection proves a write did not commit; a timeout does not. */
export function isDefiniteActionRejection(error: unknown): boolean {
  if (error instanceof ContentValidationError) return true;
  const { code, status } = (error && typeof error === 'object' ? error : {}) as Failure;
  return (
    (typeof code === 'string' &&
      ['P0001', '23505', '23514', '22023', '42501', 'PGRST301'].includes(code)) ||
    (typeof status === 'number' &&
      status >= 400 &&
      status < 500 &&
      ![408, 425, 429].includes(status))
  );
}

/** Safe action-specific copy for Error instances and transport error envelopes alike. */
export function actionFailureMessage(action: string, error: unknown): string {
  if (error instanceof ContentValidationError)
    return `${action} was not accepted. ${error.message}`;
  const { code, status, message } = (error && typeof error === 'object' ? error : {}) as Failure;
  if (
    status === 401 ||
    code === 'PGRST301' ||
    message === 'Not authenticated' ||
    message === 'Authentication required'
  ) {
    return `${action} requires you to sign in again.`;
  }
  if (status === 403 || code === '42501')
    return `${action} was not allowed. Refresh to check your access before trying again.`;
  if (code === 'P0001' && message === 'insufficient_sparks')
    return `${action} was not accepted because your Sparks balance is too low. Check your current balance.`;
  if (status === 429)
    return `${action} could not be confirmed. Too many requests were received; wait before checking its status or retrying the same action.`;
  if (isDefiniteActionRejection(error))
    return `${action} was not accepted. Check the required fields and whether this action is still available.`;
  return `${action} could not be confirmed. Check your connection and the current result before trying again. Your request may have been saved.`;
}
