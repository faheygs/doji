import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { pendingHr, useHrSave } from './hrState';
import { hrInput } from '../../../../tests/hr-fixture';

function fixture() {
  let session = {};
  const command = vi.fn().mockResolvedValue({ recorded: true }), invalidateQueries = vi.fn().mockResolvedValue(undefined), saved = vi.fn();
  const controller = { getSnapshot: () => ({ session, cache: { invalidateQueries } }), hrCommand: command } as unknown as EmployeeSessionController;
  return { controller, command, saved, invalidateQueries, changeSession: () => { session = {}; } };
}
it('keeps an immutable uncertain command across remount and only retries explicitly', async () => {
  const f = fixture(); f.command.mockRejectedValueOnce(Error('Lost acknowledgement'));
  const first = renderHook(() => useHrSave(f.controller, f.saved));
  const draft = structuredClone(hrInput);
  await act(() => first.result.current.save(draft));
  draft.data.team = 'Changed'; first.unmount();
  const next = renderHook(() => useHrSave(f.controller, f.saved));
  expect(pendingHr(f.controller)?.data.team).toBe('Support');
  await act(() => next.result.current.save(draft));
  expect(f.command).toHaveBeenCalledTimes(1);
  await act(() => next.result.current.save());
  expect(f.command.mock.calls[1]?.[0]).toEqual(f.command.mock.calls[0]?.[0]);
  expect(pendingHr(f.controller)).toBeUndefined();
  expect(f.saved).toHaveBeenCalledOnce();
});
it.each([400, 403, 409])('does not retry a definitive %s rejection', async status => {
  const f = fixture(); f.command.mockRejectedValue({ status });
  const view = renderHook(() => useHrSave(f.controller, f.saved));
  await act(() => view.result.current.save(hrInput));
  expect(pendingHr(f.controller)).toBeUndefined(); expect(f.saved).not.toHaveBeenCalled();
  expect(view.result.current.error).not.toBe(''); expect(view.result.current.busy).toBe(false);
  expect(f.invalidateQueries).toHaveBeenCalledTimes(status===409?1:0);
});
it('deduplicates rapid saves and fences late responses from an ended session', async () => {
  const f = fixture(); let finish!: () => void;
  f.command.mockImplementation(() => new Promise<void>(resolve => { finish = resolve; }));
  const view = renderHook(() => useHrSave(f.controller, f.saved));
  let request!: Promise<void>;
  act(() => { request = view.result.current.save(hrInput); void view.result.current.save(hrInput); });
  expect(f.command).toHaveBeenCalledOnce();
  f.changeSession(); await act(async () => { finish(); await request; });
  expect(f.saved).not.toHaveBeenCalled(); expect(f.invalidateQueries).not.toHaveBeenCalled();
});
it('never offers write retry after an acknowledged save whose refresh fails', async () => {
  const f = fixture(); f.invalidateQueries.mockRejectedValue(Error('Read failed'));
  const view = renderHook(() => useHrSave(f.controller, f.saved));
  await act(() => view.result.current.save(hrInput));
  expect(view.result.current.error).toContain('Saved'); expect(pendingHr(f.controller)).toBeUndefined();
  await act(() => view.result.current.save()); expect(f.command).toHaveBeenCalledOnce();
});
