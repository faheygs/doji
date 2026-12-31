jest.mock('react-native', () => {
  const native = jest.requireActual('react-native');
  Object.defineProperty(native.Platform, 'OS', { configurable: true, writable: true, value: 'ios' });
  return native;
});

type Context = typeof import('../../lib/mobileDiagnosticContext');
import { validSubmissionReport } from '../../contracts/submissionReporting';
let context: Context;
let storage: typeof import('@react-native-async-storage/async-storage').default;
jest.mock('../../lib/submissionReportStorage', () => ({
  stagingSubmissionReportingEnabled: jest.fn(() => true),
  submissionReportStorage: { account: jest.fn() },
}));

test('pre-login failures and authenticated recovery keep distinct ordered sequences', () => {
  const journey = 'diag:login-recovery-12345';
  context.recordAccountObservation(journey, 'sign_in', 'failed', 12);
  expect(context.submissionReportQueue.hasWork()).toBe(false);
  context.setDiagnosticActor('synthetic-login');
  context.recordAccountObservation(journey, 'sign_in', 'confirmed', 20);
  const batch = context.submissionReportQueue.batch(() => 'wf:login-recovery-12345', 'ios', Date.now())!;
  expect(validSubmissionReport(batch, Date.now())).toBe(true);
  expect(batch.observations.map(e => [e.sequence, e.outcome])).toEqual([[1, 'failed'], [2, 'confirmed']]);
  context.setDiagnosticActor('another-account');
  expect(context.submissionReportQueue.hasWork()).toBe(false);
});

test('pre-login buffer is bounded, expires, and clears on sign-out', () => {
  const clock = jest.spyOn(Date, 'now');
  const now = 1800000000000;
  clock.mockReturnValue(now);
  for (let i = 0; i < 30; i++) context.recordAccountObservation(`diag:login-buffer-${i.toString().padStart(10, '0')}`, 'sign_in', 'failed', 2);
  context.setDiagnosticActor('synthetic-login');
  const batch = context.submissionReportQueue.batch(() => 'wf:login-buffer-12345', 'ios', now)!;
  expect(batch.observations).toHaveLength(24);
  context.setDiagnosticActor(null);
  expect(context.submissionReportQueue.hasWork()).toBe(false);
  context.recordAccountObservation('diag:expired-login-12345', 'sign_in', 'failed', 2);
  clock.mockReturnValue(now + 900001);
  context.setDiagnosticActor('synthetic-next');
  expect(context.submissionReportQueue.hasWork()).toBe(false);
  clock.mockRestore();
});
test('active reporting connects failure and recovery with valid sequence and clears on account change', () => {
  context.setDiagnosticActor('synthetic-one');
  const changed = jest.fn();
  const stop = context.subscribeWorkflowReports(changed);
  const journey = 'diag:synthetic-submission-12345';
  context.observeDiagnosticNetwork({ isConnected: false });
  context.recordSubmissionStep(journey, 'upload', 'started', 0);
  context.recordSubmissionStep(journey, 'upload', 'failed', 50);
  const first = context.submissionReportQueue.batch(() => 'wf:synthetic-batch-0001', 'ios', Date.now())!;
  expect(validSubmissionReport(first, Date.now())).toBe(true);
  context.submissionReportQueue.acknowledge(first.id);
  context.observeDiagnosticNetwork({ isConnected: true, isInternetReachable: true });
  context.recordSubmissionStep(journey, 'upload', 'confirmed', 1000);
  context.recordSubmissionStep(journey, 'submit', 'confirmed', 1500);
  context.recordSubmissionStep(journey, 'feed', 'rendered', 1800);
  const second = context.submissionReportQueue.batch(() => 'wf:synthetic-batch-0002', 'ios', Date.now())!;
  expect(validSubmissionReport(second, Date.now())).toBe(true);
  expect(second.observations.map(e => [e.sequence, e.journey, e.outcome])).toEqual([
    [2, journey, 'confirmed'], [3, journey, 'confirmed'], [4, journey, 'rendered'],
  ]);
  expect(changed).toHaveBeenCalled();
  context.setDiagnosticActor('synthetic-two');
  expect(context.submissionReportQueue.hasWork()).toBe(false);
  stop();
});
beforeEach(() => {
  jest.clearAllMocks();
  jest.isolateModules(() => {
    const loaded = require('@react-native-async-storage/async-storage');
    storage = loaded.default ?? loaded;
    (storage.getItem as jest.Mock).mockResolvedValue(null);
    (storage.setItem as jest.Mock).mockResolvedValue(undefined);
    context = require('../../lib/mobileDiagnosticContext');
  });
  require('react-native').Platform.OS = 'ios';
});

test.each(['ios', 'android'])('separate persistent installation, per-account session, no personal identifiers (%s)', async platform => {
  require('react-native').Platform.OS = platform;
  await Promise.all([context.initializeDiagnosticInstallation(), context.initializeDiagnosticInstallation()]);
  expect(storage.getItem).toHaveBeenCalledTimes(1);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  const initial = context.mobileDiagnosticSnapshot();
  expect(initial.installation_id).toMatch(/^diag:/);
  expect(initial.installation_storage).toBe('persisted');
  context.setDiagnosticActor('private-user-A');
  context.recordDiagnosticOutcome('feed', 'failed', 2);
  const a = context.mobileDiagnosticSnapshot();
  context.setDiagnosticActor('private-user-A');
  expect(context.mobileDiagnosticSnapshot().session_id).toBe(a.session_id);
  context.setDiagnosticActor('private-user-B');
  const b = context.mobileDiagnosticSnapshot();
  expect(b.installation_id).toBe(a.installation_id);
  expect(b.session_id).not.toBe(a.session_id);
  expect(context.diagnosticSessionIsCurrent(a.session_id)).toBe(false);
  expect(context.diagnosticTimeline()).toHaveLength(1);
  expect(JSON.stringify([b, context.diagnosticTimeline()])).not.toMatch(/private|user-A|user-B/);
  context.setDiagnosticActor(null);
  expect(context.mobileDiagnosticSnapshot().authenticated).toBe(false);
});

test('valid installation reuses storage; malformed values are never sent', async () => {
  (storage.getItem as jest.Mock).mockResolvedValue('diag:existing-valid-installation-123456789');
  await context.initializeDiagnosticInstallation();
  expect(context.mobileDiagnosticSnapshot().installation_id).toBe('diag:existing-valid-installation-123456789');
  expect(storage.setItem).not.toHaveBeenCalled();
});

test.each(['read', 'write', 'invalid'])('storage %s failure cannot block startup or leak saved content', async mode => {
  if (mode === 'read') (storage.getItem as jest.Mock).mockRejectedValue(Error('private storage error'));
  if (mode === 'write') (storage.setItem as jest.Mock).mockRejectedValue(Error('private storage error'));
  if (mode === 'invalid') (storage.getItem as jest.Mock).mockResolvedValue('private@example.com');
  await expect(context.initializeDiagnosticInstallation()).resolves.toBeUndefined();
  expect(context.mobileDiagnosticSnapshot().installation_id).toMatch(/^diag:/);
  expect(JSON.stringify(context.mobileDiagnosticSnapshot())).not.toContain('private');
  expect(context.mobileDiagnosticSnapshot().installation_storage).toBe(mode === 'invalid' ? 'persisted' : 'memory_only');
});

test('allowlisted route templates, network observations and bounded detached history exclude raw data', () => {
  context.setDiagnosticScreen(['(app)', 'member', '[username]']);
  expect(context.mobileDiagnosticSnapshot().screen).toBe('(app)/member/[username]');
  context.setDiagnosticScreen(['(app)', 'member', 'private-person']);
  expect(context.mobileDiagnosticSnapshot().screen).toBe('other');
  context.observeDiagnosticNetwork({ type: 'private-SSID', isConnected: 'secret', isInternetReachable: true });
  expect(context.mobileDiagnosticSnapshot()).toMatchObject({ network_type: 'UNKNOWN', network_connected: 'unknown', network_reachable: true });
  for (let index = 0; index < 100; index++) context.recordDiagnosticOutcome('private-query-key', 'failed', 500);
  const history = context.diagnosticTimeline();
  expect(history).toHaveLength(24);
  expect(history[0].data).toMatchObject({ operation: 'other', attempts: 100 });
  history[0].data.operation = 'private-modification';
  expect(JSON.stringify([context.mobileDiagnosticSnapshot(), context.diagnosticTimeline()])).not.toMatch(/private|secret/);
});

test('SDK-native context whitelist keeps model/OS/resources, not names, IPs, identifiers or arbitrary contexts', () => {
  expect(context.safeNativeDiagnosticContexts({ device: { model: 'iPhone 17', name: 'private person phone',
    id: 'private-hardware-id', battery_level: 30, free_memory: 1234, ip_address: '192.0.2.1', simulator: false },
    os: { name: 'iOS', version: '26.1', private: 'secret' }, app: { app_build: '104', app_name: 'private' },
    arbitrary: { value: 'private' } })).toEqual({ device: { model: 'iPhone 17', battery_level: 30, free_memory: 1234, simulator: false },
    os: { name: 'iOS', version: '26.1' }, app: { app_build: '104' } });
});

test('web has no installation storage, native context or timeline collection', async () => {
  require('react-native').Platform.OS = 'web';
  await context.initializeDiagnosticInstallation();
  context.recordDiagnosticOutcome('feed', 'failed', 1);
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(context.mobileDiagnosticSnapshot()).toEqual({});
  expect(context.diagnosticTimeline()).toEqual([]);
});

test('submission counters are detached, native-only and cleared across account boundaries', () => {
  context.setDiagnosticActor('private-user-A');
  const id = 'diag:synthetic-submission-12345';
  context.recordSubmissionStep(id, 'validation', 'started', 0);
  context.recordSubmissionStep(id, 'validation', 'failed', 1);
  expect(context.submissionOutcomeSnapshot().rows).toEqual([]);
  expect(context.diagnosticTimeline().at(-1)?.data).toMatchObject({ phase: 'validation', outcome: 'failed' });
  context.recordSubmissionStep(id, 'submit', 'started', 0);
  context.recordSubmissionStep(id, 'submit', 'failed', 10);
  context.recordSubmissionStep(id, 'receipt', 'confirmed', 20);
  const snapshot = context.submissionOutcomeSnapshot();
  expect(snapshot.rows.map(row => row.outcome)).toEqual(['started', 'request_failed', 'confirmed']);
  expect(JSON.stringify(snapshot)).not.toMatch(/private|synthetic|journey_id|session_id/);
  // Existing Sentry context remains unchanged; no aggregate sender is enabled.
  expect(context.mobileDiagnosticSnapshot()).not.toHaveProperty('rows');
  expect(storage.setItem).not.toHaveBeenCalled();
  context.setDiagnosticActor('private-user-A');
  expect(context.submissionOutcomeSnapshot().rows).toHaveLength(3);
  context.setDiagnosticActor('private-user-B');
  expect(context.submissionOutcomeSnapshot().rows).toEqual([]);
  context.recordSubmissionStep(id, 'feed', 'rendered', 1);
  context.setDiagnosticActor(null);
  expect(context.submissionOutcomeSnapshot().rows).toEqual([]);
  context.recordSubmissionStep('not-a-diagnostic-id', 'submit', 'started', 1);
  context.recordSubmissionStep(id, 'submit', 'started', NaN);
  require('react-native').Platform.OS = 'web';
  context.recordSubmissionStep(id, 'submit', 'started', 1);
  expect(context.submissionOutcomeSnapshot().rows).toEqual([]);
});
