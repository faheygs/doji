import {
  SubmissionReportStorage,
  stagingSubmissionReportingEnabled,
} from '../../lib/submissionReportStorage';
import { SubmissionReportQueue } from '../../lib/submissionReportQueue';
import { createSubmissionReportSender } from '../../lib/submissionReportSender';

const start = 1797557280000;
const event = (sequence = 1) => ({
  journey: 'diag:synthetic-journey-0001',
  sequence,
  phase: 'upload' as const,
  outcome: 'failed' as const,
  observedAt: Date.now(),
  elapsedMs: 40,
  offline: true,
});
function fixture() {
  let raw: string | null = null;
  const storage = {
    getItem: jest.fn(async () => raw),
    setItem: jest.fn(async (_key: string, value: string) => {
      raw = value;
    }),
    removeItem: jest.fn(async () => {
      raw = null;
    }),
  };
  return {
    storage,
    read: () => raw,
    write: (v: string | null) => {
      raw = v;
    },
  };
}
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(start);
});
afterEach(() => {
  jest.useRealTimers();
});

test('restart preserves the exact uncertain batch and queues later recovery separately', async () => {
  const f = fixture(),
    q = new SubmissionReportQueue(),
    store = new SubmissionReportStorage(f.storage);
  const first = store.open('synthetic-account', 'ios', q);
  await first.ready;
  q.add([], [event()]);
  const original = q.batch(() => 'wf:synthetic-batch-0001', 'ios', Date.now())!;
  q.add([], [{ ...event(2), outcome: 'confirmed', offline: false }]);
  expect(await first.save()).toBe(true);
  expect(f.read()).not.toContain('synthetic-account');
  expect(f.read()!.length).toBeLessThan(32768);
  first.close();
  const restored = new SubmissionReportQueue();
  const second = new SubmissionReportStorage(f.storage).open('synthetic-account', 'ios', restored);
  await second.ready;
  expect(restored.batch(() => 'must-not-replace', 'ios', Date.now())).toEqual(original);
  restored.acknowledge(original.id);
  await second.save();
  const recovery = restored.batch(() => 'wf:synthetic-batch-0002', 'ios', Date.now())!;
  expect(recovery.observations[0]?.outcome).toBe('confirmed');
  restored.acknowledge(recovery.id);
  await second.save();
  expect(f.read()).toBeNull();
  second.close();
});

test('waiting observations survive restart without a network request having started', async () => {
  const f = fixture(),
    q = new SubmissionReportQueue();
  const first = new SubmissionReportStorage(f.storage).open('synthetic-a', 'android', q);
  await first.ready;
  q.add([], [event()]);
  await first.save();
  first.close();
  const next = new SubmissionReportQueue();
  next.add([], [{ ...event(), journey: 'diag:synthetic-new-journey', outcome: 'confirmed' }]);
  const second = new SubmissionReportStorage(f.storage).open('synthetic-a', 'android', next);
  await second.ready;
  next.add([], [{ ...event(), phase: 'feed', outcome: 'rendered' }]);
  const batch = next.batch(() => 'wf:synthetic-batch-0001', 'android', Date.now())!;
  expect(batch.observations.map((e) => e.sequence)).toEqual([1, 2, 3]);
  expect(batch.observations.map((e) => e.outcome)).toEqual(['failed', 'confirmed', 'rendered']);
  second.close();
});

test.each(['other-account', null])(
  'account change to %s deletes saved and blocks old lease',
  async (account) => {
    const f = fixture(),
      q = new SubmissionReportQueue(),
      store = new SubmissionReportStorage(f.storage);
    const first = store.open('synthetic-a', 'ios', q);
    await first.ready;
    q.add([], [event()]);
    await first.save();
    store.account(account);
    expect(await first.save()).toBe(false);
    expect(f.read()).toBeNull();
    first.close();
  },
);

test('a different account at cold startup cannot inherit the saved queue', async () => {
  const f = fixture(),
    q = new SubmissionReportQueue();
  const first = new SubmissionReportStorage(f.storage).open('synthetic-a', 'ios', q);
  await first.ready;
  q.add([], [event()]);
  await first.save();
  first.close();
  const next = new SubmissionReportQueue();
  const second = new SubmissionReportStorage(f.storage).open('synthetic-b', 'ios', next);
  await second.ready;
  expect(next.hasWork()).toBe(false);
  expect(f.read()).toBeNull();
  second.close();
});

test('logout waits behind in-flight storage writes, so late completion cannot resurrect data', async () => {
  const f = fixture(),
    q = new SubmissionReportQueue(),
    store = new SubmissionReportStorage(f.storage);
  const lease = store.open('synthetic-a', 'ios', q);
  await lease.ready;
  q.add([], [event()]);
  let finish!: () => void;
  f.storage.setItem.mockImplementationOnce(async (_key, raw) => {
    await new Promise<void>((resolve) => {
      finish = resolve;
    });
    f.write(raw);
  });
  const save = lease.save();
  await jest.advanceTimersByTimeAsync(0);
  store.account(null);
  finish();
  await save;
  await jest.advanceTimersByTimeAsync(0);
  expect(f.read()).toBeNull();
  lease.close();
});

test('expiry removes the outbox while active, and cold startup drops expired batches', async () => {
  const f = fixture(),
    q = new SubmissionReportQueue();
  const lease = new SubmissionReportStorage(f.storage).open('synthetic-a', 'ios', q);
  await lease.ready;
  q.add([], [event()]);
  q.batch(() => 'wf:synthetic-batch-0001', 'ios', Date.now());
  await lease.save();
  const raw = f.read()!;
  await jest.advanceTimersByTimeAsync(86400002);
  expect(f.read()).toBeNull();
  expect(q.hasWork()).toBe(false);
  lease.close();
  f.write(raw);
  const next = new SubmissionReportQueue();
  const second = new SubmissionReportStorage(f.storage).open('synthetic-a', 'ios', next);
  await second.ready;
  await second.save();
  expect(next.hasWork()).toBe(false);
  expect(f.read()).toBeNull();
  second.close();
});

test.each(['private-field', 'oversize', 'malformed', 'other-platform'])(
  'rejects %s stored evidence',
  async (kind) => {
    const f = fixture(),
      q = new SubmissionReportQueue();
    const lease = new SubmissionReportStorage(f.storage).open('synthetic-a', 'ios', q);
    await lease.ready;
    q.add([], [event()]);
    await lease.save();
    lease.close();
    const parsed = JSON.parse(f.read()!);
    if (kind === 'private-field') parsed.queue.waiting.observations[0].caption = 'not allowed';
    if (kind === 'other-platform') parsed.queue.waiting.platform = 'android';
    f.write(
      kind === 'oversize' ? 'x'.repeat(32769) : kind === 'malformed' ? '{' : JSON.stringify(parsed),
    );
    const next = new SubmissionReportQueue();
    const second = new SubmissionReportStorage(f.storage).open('synthetic-a', 'ios', next);
    await second.ready;
    expect(next.hasWork()).toBe(false);
    expect(f.read()).toBeNull();
    second.close();
  },
);

test('storage failure blocks diagnostics only and retries restore before any later write', async () => {
  const f = fixture(),
    q = new SubmissionReportQueue();
  f.storage.getItem.mockRejectedValueOnce(Error('storage unavailable'));
  const lease = new SubmissionReportStorage(f.storage).open('synthetic-a', 'ios', q);
  await expect(lease.ready).rejects.toThrow('storage unavailable');
  q.add([], [event()]);
  expect(await lease.save()).toBe(true);
  f.storage.setItem.mockRejectedValueOnce(Error('full'));
  expect(await lease.save()).toBe(false);
  expect(q.hasWork()).toBe(true);
  lease.close();
});

test('transport persists before sending, and removes only acknowledged evidence', async () => {
  const f = fixture(),
    q = new SubmissionReportQueue();
  const lease = new SubmissionReportStorage(f.storage).open('synthetic-a', 'ios', q);
  await lease.ready;
  const fetcher = jest.fn(async () => {
    expect(JSON.parse(f.read()!).queue.pending.id).toBe('wf:synthetic-batch-0001');
    return new Response(null, { status: 204 });
  });
  const sender = createSubmissionReportSender({
    queue: q,
    current: () => ({ session: 'one', token: 'test', platform: 'ios' }),
    available: () => true,
    id: () => 'wf:synthetic-batch-0001',
    now: Date.now,
    fetch: fetcher,
    persist: lease.save,
  });
  q.add([], [event()]);
  sender.changed();
  await jest.advanceTimersByTimeAsync(1000);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(f.read()).toBeNull();
  sender.dispose();
  lease.close();
});

test('production and mismatched bindings never enable the Staging outbox', () => {
  const old = { ...process.env };
  try {
    process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED = 'true';
    process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT = 'staging';
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://ohrcupagdoilkwhecict.supabase.co';
    expect(stagingSubmissionReportingEnabled()).toBe(true);
    process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT = 'production';
    expect(stagingSubmissionReportingEnabled()).toBe(false);
    process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT = 'staging';
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.invalid';
    expect(stagingSubmissionReportingEnabled()).toBe(false);
  } finally {
    process.env = old;
  }
});
