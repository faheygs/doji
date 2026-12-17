import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { pendingAccess, type AccessDraft } from './pendingAccess';
import { useAccessSave } from './useAccessSave';

afterEach(cleanup);
const draft: AccessDraft = { action: 'replace', target: '11111111-1111-4111-8111-111111111111',
  expectedVersion: '2026-12-16T10:00:00Z', roles: ['moderator'] };
function fixture() {
  let session: object | undefined = {};
  const command = vi.fn().mockResolvedValue({ recorded: true });
  const controller = { getSnapshot: () => ({ session }), accessCommand: command } as unknown as EmployeeSessionController;
  const saved = vi.fn(async () => {});
  return { controller, command, saved, changeSession: () => { session = {}; } };
}
it('sends one immutable payload on rapid taps and clears pending state after acknowledgement', async () => {
  const f = fixture(); let finish!: () => void;
  f.command.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
  const { result } = renderHook(() => useAccessSave(f.controller, f.saved));
  const selection = structuredClone(draft);
  let request!: Promise<void>;
  act(() => { request = result.current.save(selection); void result.current.save(selection); });
  expect(result.current.busy).toBe(true);
  selection.roles.push('operations');
  expect(f.command).toHaveBeenCalledTimes(1);
  expect(f.command.mock.calls[0]?.[0]).toMatchObject({ roles: ['moderator'], reason: '' });
  await act(async () => { finish(); await request; });
  expect(f.saved).toHaveBeenCalledTimes(1);
  expect(result.current.busy).toBe(false);
  expect(pendingAccess(f.controller)).toBeUndefined();
});
it.each([400, 403, 409])('clears a definitively rejected %s change without silently retrying', async status => {
  const f = fixture(); f.command.mockRejectedValue({ status });
  const { result } = renderHook(() => useAccessSave(f.controller, f.saved));
  await act(() => result.current.save(draft));
  expect(result.current.error).not.toBe('');
  expect(result.current.retry).toBe(false);
  expect(f.command).toHaveBeenCalledTimes(1);
  expect(f.saved).not.toHaveBeenCalled();
});
it('retains an unknown change across remount and refuses to replace it with another selection', async () => {
  const f = fixture(); f.command.mockRejectedValueOnce(new Error('Unknown response'));
  const first = renderHook(() => useAccessSave(f.controller, f.saved));
  await act(() => first.result.current.save(draft));
  first.unmount();
  const next = renderHook(() => useAccessSave(f.controller, f.saved));
  expect(next.result.current.retry).toBe(true);
  expect(f.command).toHaveBeenCalledTimes(1);
  await act(() => next.result.current.save({ ...draft, roles: [] }));
  expect(f.command).toHaveBeenCalledTimes(1);
  await act(() => next.result.current.save());
  expect(f.command.mock.calls[1]?.[0]).toEqual(f.command.mock.calls[0]?.[0]);
  expect(f.saved).toHaveBeenCalledTimes(1);
});
it('does not offer write retry when only the follow-up read fails', async () => {
  const f = fixture(); f.saved.mockRejectedValue(new Error('Read unavailable'));
  const { result } = renderHook(() => useAccessSave(f.controller, f.saved));
  await act(() => result.current.save(draft));
  expect(result.current.error).toContain('Changes saved');
  expect(result.current.retry).toBe(false);
  await act(() => result.current.save());
  expect(f.command).toHaveBeenCalledTimes(1);
});
it('fences a late result after the employee session changes', async () => {
  const f = fixture(); let finish!: () => void;
  f.command.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
  const { result, rerender } = renderHook(() => useAccessSave(f.controller, f.saved));
  let request!: Promise<void>;
  act(() => { request = result.current.save(draft); });
  f.changeSession();
  await act(async () => { finish(); await request; });
  rerender();
  expect(f.saved).not.toHaveBeenCalled();
  expect(pendingAccess(f.controller)).toBeUndefined();
});
