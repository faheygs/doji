import { accountFailure, accountOperation } from '../../lib/accountMonitoring';
import { mobileDiagnosticSnapshot, recordAccountObservation } from '../../lib/mobileDiagnosticContext';
import { stagingSubmissionReportingEnabled } from '../../lib/submissionReportStorage';
import { validSubmissionObservation } from '../../contracts/submissionReporting';

jest.mock('../../lib/mobileDiagnosticContext', () => ({ mobileDiagnosticSnapshot: jest.fn(), recordAccountObservation: jest.fn() }));
jest.mock('../../lib/submissionReportStorage', () => ({ stagingSubmissionReportingEnabled: jest.fn() }));
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(stagingSubmissionReportingEnabled).mockReturnValue(true);
  jest.mocked(mobileDiagnosticSnapshot).mockReturnValue({ session_id: 'first', authenticated: true });
  jest.mocked(recordAccountObservation).mockImplementation(() => {});
});
test('only Staging opt-in emits; uncertain retry keeps identity and confirmed next save is distinct', () => {
  const monitor = accountOperation('profile_save');
  monitor.begin().finish('unconfirmed');
  monitor.begin().finish('confirmed');
  monitor.begin().finish('confirmed');
  const calls = jest.mocked(recordAccountObservation).mock.calls;
  expect(calls[0][0]).toBe(calls[1][0]); expect(calls[2][0]).not.toBe(calls[0][0]);
  jest.mocked(stagingSubmissionReportingEnabled).mockReturnValue(false);
  monitor.begin().finish('failed'); expect(recordAccountObservation).toHaveBeenCalledTimes(3);
});
test('late account results are fenced and diagnostic failures never escape', () => {
  const monitor = accountOperation('profile_save'), first = monitor.begin();
  jest.mocked(mobileDiagnosticSnapshot).mockReturnValue({ session_id: 'second', authenticated: true });
  first.finish('confirmed'); expect(recordAccountObservation).not.toHaveBeenCalled();
  jest.mocked(recordAccountObservation).mockImplementation(() => { throw Error('storage unavailable'); });
  expect(() => monitor.begin().finish('failed')).not.toThrow();
});
test('bootstrap timeout may resolve once; rejection and reset cannot recover an unrelated attempt', () => {
  const monitor = accountOperation('session_restore'), first = monitor.begin();
  first.finish('unconfirmed'); first.finish('confirmed'); first.finish('confirmed');
  expect(recordAccountObservation).toHaveBeenCalledTimes(2);
  monitor.begin().finish('failed'); monitor.reset(); monitor.begin().finish('confirmed');
  const calls = jest.mocked(recordAccountObservation).mock.calls;
  expect(calls[2][0]).not.toBe(calls[3][0]);
});
test('expected rejections are not service failures; unknown profile responses stay unconfirmed', () => {
  expect(accountFailure({ code: 'invalid_credentials' })).toBe('rejected');
  expect(accountFailure({ code: '23505' }, true)).toBe('rejected');
  expect(accountFailure(new Error('private raw error'), true)).toBe('unconfirmed');
  expect(accountFailure({ status: 503 })).toBe('failed');
});

test('reset fences an in-flight observation before another identity or operation starts', () => {
  const monitor = accountOperation('sign_in');
  const first = monitor.begin();
  monitor.reset();
  const second = monitor.begin();
  first.finish('failed');
  second.finish('confirmed');
  expect(recordAccountObservation).toHaveBeenCalledTimes(1);
  expect(jest.mocked(recordAccountObservation).mock.calls[0][2]).toBe('confirmed');
});
test('fixed schema rejects private fields and impossible outcomes', () => {
  const event = { journey: 'diag:account-test-123', sequence: 1, phase: 'profile_save', outcome: 'unconfirmed', observedAt: Date.now(), elapsedMs: 2, offline: true };
  expect(validSubmissionObservation(event, Date.now())).toBe(true);
  expect(validSubmissionObservation({ ...event, email: 'synthetic@example.test' }, Date.now())).toBe(false);
  expect(validSubmissionObservation({ ...event, outcome: 'rendered' }, Date.now())).toBe(false);
  expect(validSubmissionObservation({ ...event, outcome: 'signed_out' }, Date.now())).toBe(false);
  expect(validSubmissionObservation({ ...event, phase: 'upload' }, Date.now())).toBe(false);
});
