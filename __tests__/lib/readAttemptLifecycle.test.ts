import { Platform } from 'react-native';
import * as Sentry from '@sentry/react-native';
import { normalize } from '@sentry/core';
import { beginReadDiagnostics, finishReadDiagnostics, observedMemberFetch, readAttemptLifecycle } from '../../lib/memberReadDiagnostics';
import { observeDiagnosticAppState, observeDiagnosticNetwork, setDiagnosticActor } from '../../lib/mobileDiagnosticContext';
import { apiAttemptDetails, reportApiFailure, sanitizeApiFailureEvent } from '../../lib/apiFailureTelemetry';

const mockScope = { setTag: jest.fn(), setContext: jest.fn(), setFingerprint: jest.fn() };
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(), addBreadcrumb: jest.fn(), captureException: jest.fn(),
  withScope: (work: (scope: typeof mockScope) => void) => work(mockScope),
}));
const original = { fetch: global.fetch, os: Platform.OS, dev: __DEV__ };
beforeEach(() => {
  jest.useFakeTimers(); jest.clearAllMocks(); jest.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  Platform.OS = 'android'; (global as any).__DEV__ = false;
  setDiagnosticActor('private-member'); observeDiagnosticAppState('active');
});
afterEach(() => {
  setDiagnosticActor(null); global.fetch = original.fetch; Platform.OS = original.os;
  (global as any).__DEV__ = original.dev; jest.useRealTimers();
});
const timeout = () => Object.assign(new Error('private failure'), { name: 'TimeoutError', abortSource: 'deadline', timeoutMs: 8000 });

test('each retry retains its own lifecycle/body evidence after Sentry normalization and privacy filtering', async () => {
  const first = new AbortController(); beginReadDiagnostics(first.signal, 'supabase');
  let release!: (body: string) => void;
  global.fetch = jest.fn().mockResolvedValue({ status: 200, headers: new Headers({ 'content-type': 'application/json' }),
    text: () => new Promise<string>(resolve => { release = resolve; }) });
  const response = await observedMemberFetch('https://private.test/rest/v1/badge_tiers?member=private', { signal: first.signal });
  const body = response.text();
  observeDiagnosticAppState('background'); jest.advanceTimersByTime(41_000); observeDiagnosticAppState('active');
  const firstError = timeout(); finishReadDiagnostics(first.signal, firstError);
  const firstAttempt = apiAttemptDetails(firstError);
  expect(firstAttempt).toMatchObject({ wall_elapsed_ms: 41000, lifecycle_changes_during_request: 2,
    body_state: 'reading', response_status: 200, stage: 'headers' });

  const second = new AbortController(); beginReadDiagnostics(second.signal, 'supabase');
  jest.advanceTimersByTime(8000);
  const secondError = timeout(); finishReadDiagnostics(second.signal, secondError);
  reportApiFailure('query', 'badgeTiers', secondError, {
    attempt_count: 2, fetch_elapsed_ms: 49000, attempts: [firstAttempt, apiAttemptDetails(secondError)],
  });
  expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  const contexts = Object.fromEntries(mockScope.setContext.mock.calls);
  const sanitized = sanitizeApiFailureEvent({ tags: { area: 'api' }, contexts: normalize(contexts, 3) } as never, {});
  expect(sanitized).toMatchObject({ contexts: { api: { wall_elapsed_ms: 8000, lifecycle_changes_during_request: 0,
    first_attempt: { wall_elapsed_ms: 41000, lifecycle_changes_during_request: 2, body_state: 'reading', response_status: 200 } } } });
  expect(JSON.stringify(sanitized)).not.toMatch(/private|\[Object\]/);
  release('private body'); await body;
  expect(apiAttemptDetails(firstError)).toEqual(firstAttempt);
});

test('network changes are request-scoped and cross-account settlement never borrows the replacement context', () => {
  observeDiagnosticNetwork({ type: 'WIFI', isConnected: true });
  const first = new AbortController(); beginReadDiagnostics(first.signal, 'supabase');
  observeDiagnosticNetwork({ type: 'NONE', isConnected: false });
  const failure = timeout(); finishReadDiagnostics(first.signal, failure);
  expect(readAttemptLifecycle(failure)).toMatchObject({ network_changes_during_request: 1 });
  const old = new AbortController(); beginReadDiagnostics(old.signal, 'supabase');
  setDiagnosticActor('private-other'); observeDiagnosticAppState('background');
  const late = timeout(); finishReadDiagnostics(old.signal, late);
  expect(readAttemptLifecycle(late)).toEqual({ wall_elapsed_ms: 0, session_changed: true });
  expect(readAttemptLifecycle(null)).toEqual({});
  expect(readAttemptLifecycle(new Error('untracked'))).toEqual({});
});

test('web failures do not gain mobile lifecycle evidence', () => {
  Platform.OS = 'web';
  const request = new AbortController(); beginReadDiagnostics(request.signal, 'supabase');
  const error = timeout(); finishReadDiagnostics(request.signal, error);
  expect(readAttemptLifecycle(error)).toEqual({});
});
