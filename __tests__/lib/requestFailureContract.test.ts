import * as Sentry from '@sentry/react-native';
import { apiAttemptDetails, apiFailureDetails, reportApiFailure } from '../../lib/apiFailureTelemetry';
import { boundedSupabaseFetch } from '../../lib/supabaseFetch';
import { commandError } from '../../lib/commandGatewayTransport';
import { awaitCommandAuthentication } from '../../lib/commandAuthentication';
import { formatAuthError } from '../../lib/authErrors';
import { RequestTimeoutError } from '../../lib/requestTimeout';

const mockScope = { setTag: jest.fn(), setContext: jest.fn(), setFingerprint: jest.fn() };
jest.mock('@sentry/react-native', () => ({
  addBreadcrumb: jest.fn(), captureException: jest.fn(),
  withScope: (callback: (scope: typeof mockScope) => void) => callback(mockScope),
}));
const originalFetch = global.fetch, originalDev = __DEV__;
beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); });
afterEach(() => { global.fetch = originalFetch; (global as any).__DEV__ = originalDev; jest.useRealTimers(); });

test.each([
  [{ name: 'AbortError', message: 'Request timed out' }, 'timeout'],
  [{ name: 'AbortError', abortSource: 'deadline' }, 'timeout'],
  [{ name: 'AbortError', abortSource: 'parent', message: 'timed out' }, 'cancelled'],
  [{ name: 'AbortError', abortSource: 'manual' }, 'cancelled'],
  [{ name: 'AbortError', abortSource: 'none' }, 'unexpected'],
  [{ name: 'AbortError' }, 'unexpected'],
  [{ name: 'AbortError', code: 'DOJI_PUSH_INTERRUPTED' }, 'cancelled'],
  [{ status: 403, name: 'AbortError', abortSource: 'deadline' }, 'authorization'],
  [{ status: 503, name: 'AbortError', abortSource: 'parent' }, 'server'],
  [{ status: 504, name: 'AbortError', abortSource: 'parent' }, 'timeout'],
  [{ code: 'DOJI_COMMAND_AUTH_TIMEOUT' }, 'timeout'],
])('classifies evidence without hiding HTTP rejection: %j', (error, kind) => {
  expect(apiFailureDetails(error).kind).toBe(kind);
});

test.each(['response_headers', 'response_body'] as const)('deadline at %s produces actionable safe reporting', async boundary => {
  (global as any).__DEV__ = false; // Mocked Sentry only; never external reporting.
  jest.setSystemTime(boundary === 'response_headers' ? 2_000_000_000_000 : 2_000_000_120_000);
  global.fetch = jest.fn(() => boundary === 'response_headers' ? new Promise<Response>(() => {})
    : Promise.resolve({ status: 200, text: () => new Promise<string>(() => {}) } as Response));
  const result = boundedSupabaseFetch('https://test.supabase.co/auth/v1/token').catch(error => error);
  await jest.advanceTimersByTimeAsync(15_000);
  const error = await result;
  expect(error).toBeInstanceOf(RequestTimeoutError);
  expect(apiAttemptDetails(error)).toMatchObject({ kind: 'timeout', failure_boundary: boundary, deadline_ms: 15000 });
  reportApiFailure('query', 'profile', error);
  reportApiFailure('mutation', 'other', error);
  expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  expect(mockScope.setContext).toHaveBeenCalledWith('api', expect.objectContaining({ kind: 'timeout', failure_boundary: boundary,
    failure_phase: boundary === 'response_headers' ? 'awaiting_headers' : 'body_read' }));
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

test('authentication deadline survives command wrapping without retrying the command', async () => {
  const result = awaitCommandAuthentication(new Promise(() => {})).catch(error => error);
  await jest.advanceTimersByTimeAsync(8000);
  const original = await result;
  expect(apiAttemptDetails(original)).toMatchObject({ kind: 'timeout', failure_boundary: 'session_wait', deadline_ms: 8000 });
  expect(apiAttemptDetails(commandError(original, 'Could not authenticate'))).toMatchObject({
    kind: 'timeout', error_type: 'TimeoutError', abort_source: 'deadline', deadline_ms: 8000,
  });
  expect(jest.getTimerCount()).toBe(0);
});

test('untrusted phase fields are not exported as local timeout evidence', () => {
  expect(apiAttemptDetails({ name: 'TimeoutError', failure_boundary: 'private value' })).not.toHaveProperty('failure_boundary');
});

test('sign-in timeout does not suggest credential rejection or password reset', () => {
  expect(formatAuthError({ name: 'AuthRetryableFetchError', message: 'Request timed out' }))
    .toBe('Sign-in took too long. Please try again. You don’t need to reset your password.');
});
test.each(['signUp', 'passwordReset'] as const)('%s keeps an uncertain outcome explicit and private', action => {
  const result = formatAuthError(new Error('private database secret'), action);
  expect(result).toContain('couldn’t confirm');
  expect(result).not.toMatch(/private|secret|Something went wrong/);
});
test('Dev suppression and normal cancellation remain off at the reporting boundary', () => {
  (global as any).__DEV__ = true;
  reportApiFailure('query', 'profile', new RequestTimeoutError(15000, 'response_headers'));
  (global as any).__DEV__ = false;
  reportApiFailure('query', 'profile', { name: 'AbortError', abortSource: 'parent' });
  expect(Sentry.captureException).not.toHaveBeenCalled();
});
