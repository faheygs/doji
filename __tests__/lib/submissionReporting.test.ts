import { SubmissionReportQueue } from '../../lib/submissionReportQueue';
import { createSubmissionReportSender } from '../../lib/submissionReportSender';
import { validSubmissionReport } from '../../contracts/submissionReporting';

const start = 1797557280000;
const event = (sequence = 1) => ({
  journey: 'diag:synthetic-journey-0001',
  sequence,
  phase: 'upload' as const,
  outcome: 'failed' as const,
  observedAt: start,
  elapsedMs: 40,
  offline: true,
});
const row = {
  phase: 'upload' as const,
  outcome: 'request_failed' as const,
  count: 1,
  capped: false,
};
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(start);
});
afterEach(() => {
  jest.useRealTimers();
});
function setup() {
  const queue = new SubmissionReportQueue();
  let actor = 'session-one',
    online = true,
    serial = 0;
  const fetcher = jest
    .fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>()
    .mockResolvedValue(new Response(null, { status: 204 }));
  const sender = createSubmissionReportSender({
    queue,
    current: () => ({ session: actor, token: 'synthetic-token', platform: 'ios' }),
    available: () => online,
    id: () => `wf:synthetic-batch-${++serial}`,
    now: Date.now,
    fetch: fetcher,
  });
  return {
    queue,
    sender,
    fetcher,
    setActor: (v: string) => {
      actor = v;
    },
    setOnline: (v: boolean) => {
      online = v;
    },
  };
}
test('acknowledged batches clear only their own data; protocol rejects private fields', () => {
  const queue = new SubmissionReportQueue();
  queue.add([row], [event()]);
  const batch = queue.batch(() => 'wf:synthetic-batch-0001', 'ios', start)!;
  expect(validSubmissionReport(batch, start)).toBe(true);
  expect(validSubmissionReport({ ...batch, answer: 'private' }, start)).toBe(false);
  expect(
    validSubmissionReport({ ...batch, observations: [{ ...event(), actor: 'private' }] }, start),
  ).toBe(false);
  queue.add([row], [event(2)]);
  expect(queue.batch(() => 'unused', 'ios', start + 1000)).toBe(batch);
  queue.acknowledge('not-the-batch');
  expect(queue.hasWork()).toBe(true);
  queue.acknowledge(batch.id);
  expect(
    queue.batch(() => 'wf:synthetic-batch-0002', 'ios', start)?.observations[0]?.sequence,
  ).toBe(2);
});
test('offline background delay no longer expires the iPhone outcomes at fifteen minutes', async () => {
  const s = setup();
  s.setOnline(false);
  s.queue.add([row], [event()]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(16 * 60000);
  expect(s.fetcher).not.toHaveBeenCalled();
  s.setOnline(true);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(1000);
  expect(JSON.parse(String(s.fetcher.mock.calls[0]?.[1]?.body)).observations).toEqual([event()]);
  expect(s.queue.hasWork()).toBe(false);
  s.sender.dispose();
});
test('lost acknowledgement retries identical evidence, then sends newly queued recovery separately', async () => {
  const s = setup();
  s.fetcher.mockRejectedValueOnce(Error('offline'));
  s.queue.add([row], [event()]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(1000);
  s.queue.add([], [{ ...event(2), outcome: 'confirmed', offline: false }]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(120000);
  expect(s.fetcher.mock.calls[1]?.[1]?.body).toBe(s.fetcher.mock.calls[0]?.[1]?.body);
  await jest.advanceTimersByTimeAsync(60000);
  expect(JSON.parse(String(s.fetcher.mock.calls[2]?.[1]?.body)).observations[0].outcome).toBe(
    'confirmed',
  );
  expect(s.queue.hasWork()).toBe(false);
  s.sender.dispose();
});
test('HTTP rejection is not an acknowledgement and account switching cannot send old evidence', async () => {
  const s = setup();
  s.fetcher.mockResolvedValue(new Response(null, { status: 503 }));
  s.queue.add([row], [event()]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(1000);
  expect(s.queue.hasWork()).toBe(true);
  s.setActor('session-two');
  await jest.advanceTimersByTimeAsync(120000);
  expect(s.fetcher).toHaveBeenCalledTimes(1);
  s.sender.dispose();
});
test('caps pending evidence explicitly and retains immutable batch across newer observations', () => {
  const q = new SubmissionReportQueue();
  q.add([{ ...row, count: 15000 }], [event()]);
  q.add([row]);
  q.add(
    [],
    Array.from({ length: 30 }, (_, i) => event(i + 2)),
  );
  const batch = q.batch(() => 'wf:synthetic-batch-0001', 'ios', start)!;
  expect(batch.rows[0]).toMatchObject({ count: 15000, capped: true });
  expect(batch.observations).toHaveLength(24);
  expect(batch.limited).toBe(true);
  expect(q.batch(() => 'unused', 'ios', start + 1000)).toBe(batch);
});
test('routine counts keep the fifteen-minute budget; submission evidence advances the queued wake', async () => {
  const s = setup();
  s.queue.add([row]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(1000);
  s.queue.add([row]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(60000);
  expect(s.fetcher).toHaveBeenCalledTimes(1);
  s.queue.add([], [{ ...event(), observedAt: Date.now() }]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(1000);
  expect(s.fetcher).toHaveBeenCalledTimes(2);
  s.sender.dispose();
});
test('a stalled diagnostic request has a deadline; no idle timer remains after acknowledgement', async () => {
  const s = setup();
  s.fetcher.mockImplementationOnce(() => new Promise(() => {}));
  s.queue.add([row], [event()]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(3000);
  expect(s.fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  await jest.advanceTimersByTimeAsync(120000);
  expect(s.fetcher).toHaveBeenCalledTimes(2);
  expect(jest.getTimerCount()).toBe(0);
  s.sender.dispose();
});
test('expired events cannot leave an invalid empty pending batch that blocks future reports', () => {
  const q = new SubmissionReportQueue();
  q.add([], [event()]);
  expect(q.batch(() => 'wf:synthetic-expired-0001', 'ios', start + 86400001)).toBeUndefined();
  expect(q.hasWork()).toBe(false);
  jest.setSystemTime(start + 86400001);
  q.add([row]);
  const batch = q.batch(() => 'wf:synthetic-new-0001', 'ios', start + 86400001)!;
  expect(validSubmissionReport(batch, start + 86400001)).toBe(true);
  expect(batch.limited).toBe(true);
});
test('disposing an in-flight sender cannot clear the next session when a late response arrives', async () => {
  const s = setup();
  let finish!: (response: Response) => void;
  s.fetcher.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  s.queue.add([row]);
  s.sender.changed();
  await jest.advanceTimersByTimeAsync(1000);
  s.sender.dispose();
  s.queue.add([row]);
  finish(new Response(null, { status: 204 }));
  await jest.advanceTimersByTimeAsync(0);
  expect(s.queue.hasWork()).toBe(true);
  expect(jest.getTimerCount()).toBe(0);
});
