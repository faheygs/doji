import { expect, it, vi } from 'vitest';
import { createDecisionRecovery, recoveryIntent, type RecoveryRequest } from './decision-recovery';
const id = '99770000-0000-4000-8000-000000000001';
const key = '99770000-0000-4000-8000-000000000002';
const read: RecoveryRequest = { action: 'read', kind: 'report', id };
const wire = () => ({
  request_id: key,
  kind: 'report',
  case_id: id,
  command_name: 'admin_decide_report_v3',
  args: { p_report_id: id, p_idempotency_key: key },
  state: 'prepared',
  receipt: null,
  rejection: null,
  acknowledged_at: null,
});
it('validates exact record, command, key and settled state without treating invalid reads as empty', () => {
  expect(recoveryIntent({ intent: null }, read)).toBeNull();
  expect(recoveryIntent({ intent: wire() }, read)?.requestId).toBe(key);
  for (const patch of [
    { kind: 'appeal' },
    { case_id: key },
    { request_id: 'bad' },
    { args: {} },
    { command_name: 'arbitrary' },
    { state: 'confirmed' },
    { state: 'rejected' },
    { state: 'unknown' },
    { acknowledged_at: 'bad' },
  ])
    expect(() => recoveryIntent({ intent: { ...wire(), ...patch } }, read)).toThrow();
  expect(() => recoveryIntent({}, read)).toThrow();
  expect(() =>
    recoveryIntent({ intent: null }, { ...read, action: 'execute', requestId: key }),
  ).toThrow();
});
function fixture() {
  const state = {
    phase: 'ready',
    session: { realm: 'employee', subject: id, epoch: '1' },
    operator: { capabilities: { moderation_read: true, moderation_write: true } },
  };
  const request = vi.fn().mockResolvedValue({ intent: null });
  const options = {
    state: () => state,
    transport: { request, assertSessionFresh: vi.fn() },
    restore: vi.fn(),
    signOut: vi.fn(),
    touch: vi.fn(),
  };
  const client = createDecisionRecovery(
    options as unknown as Parameters<typeof createDecisionRecovery>[0],
  );
  return { state, request, options, client };
}
it('uses the protected route once; permission loss and aborted/late responses fail closed', async () => {
  const f = fixture(),
    abort = new AbortController();
  expect(await f.client(read, abort.signal)).toBeNull();
  expect(f.request).toHaveBeenCalledWith('/moderation/recovery', { method: 'POST', body: read });
  expect(f.options.touch).not.toHaveBeenCalled();
  f.state.operator.capabilities.moderation_read = false;
  await expect(f.client(read, abort.signal)).rejects.toMatchObject({ status: 403 });
  expect(f.request).toHaveBeenCalledTimes(1);
  f.state.operator.capabilities.moderation_read = true;
  f.request.mockImplementationOnce(async () => {
    f.state.session = { ...f.state.session, epoch: '2' };
    return { intent: wire() };
  });
  await expect(f.client(read, abort.signal)).rejects.toMatchObject({ status: 403 });
  abort.abort();
  await expect(f.client(read, abort.signal)).rejects.toThrow();
  expect(f.request).toHaveBeenCalledTimes(2);
});
it('does not resend after denial or uncertain failure, and preserves the original request during I/O', async () => {
  const f = fixture(),
    signal = new AbortController().signal;
  f.request.mockRejectedValueOnce({ status: 403 });
  await expect(f.client(read, signal)).rejects.toMatchObject({ status: 403 });
  expect(f.options.restore).toHaveBeenCalledTimes(1);
  f.request.mockRejectedValueOnce(Error('Synthetic lost result'));
  await expect(f.client(read, signal)).rejects.toThrow('Synthetic');
  expect(f.request).toHaveBeenCalledTimes(2);
  const input = { ...read, action: 'execute', requestId: key } as const;
  f.request.mockImplementationOnce(async (_path, request) => {
    expect(request.body).not.toBe(input);
    return { intent: { ...wire(), state: 'confirmed', receipt: { report_id: id } } };
  });
  expect((await f.client(input, signal))?.state).toBe('confirmed');
  expect(f.options.touch).toHaveBeenCalledTimes(1);
});
