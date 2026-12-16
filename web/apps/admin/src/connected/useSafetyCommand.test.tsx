import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { safetyRecord } from '@doji/portal-data/safety-record';
import { safetyActor, safetyFixture, safetyId } from '../../../../tests/safety-fixture';
import { useSafetyCommand } from './useSafetyCommand';

const caches: QueryClient[] = [];
const item = () => safetyRecord(safetyFixture(), safetyId);
const input = {
  action: 'needs_information',
  note: 'Synthetic exact content location check.',
  message: 'Please supply the exact content location.',
} as const;
beforeEach(() =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unexpected network');
    }),
  ),
);
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function fixture() {
  const cache = new QueryClient();
  caches.push(cache);
  const state = { session: { realm: 'employee', subject: safetyActor, epoch: 'one' }, cache };
  const changeSafety = vi
    .fn<EmployeeSessionController['changeSafety']>()
    .mockResolvedValue({ id: safetyId, revision: 2 });
  const controller = {
    getSnapshot: () => state,
    changeSafety,
  } as unknown as EmployeeSessionController;
  const mount = (id = safetyId) => renderHook(() => useSafetyCommand(controller, id));
  return { state, cache, changeSafety, mount };
}
it('retains the original payload, key and queue through navigation and newer record reads', async () => {
  const f = fixture();
  f.changeSafety.mockRejectedValueOnce(Error('Synthetic lost acknowledgement'));
  const first = f.mount();
  await act(async () => {
    await first.result.current.submit(item(), input);
  });
  const [command, queue] = f.changeSafety.mock.calls[0]!;
  expect(Object.isFrozen(command)).toBe(true);
  expect(Object.isFrozen(command.p_input)).toBe(true);
  const fresh = { ...item(), revision: 9, canWrite: false, queue: 'restricted_safety' as const };
  expect(first.result.current.refreshed(fresh)).toBe(false);
  first.unmount();
  const second = f.mount();
  expect(second.result.current.uncertain).toBe(true);
  expect(f.changeSafety).toHaveBeenCalledTimes(1);
  await act(async () => {
    await second.result.current.submit(fresh, {
      action: 'reopen',
      note: 'Different action.',
      message: 'Different response.',
    });
  });
  expect(f.changeSafety.mock.calls[1]![0]).toBe(command);
  expect(f.changeSafety.mock.calls[1]![1]).toBe(queue);
  expect(second.result.current.uncertain).toBe(false);
  second.unmount();
  expect(f.mount().result.current.uncertain).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
it('requires valid input and a writable matching record for a new command', async () => {
  const f = fixture(),
    hook = f.mount();
  await act(async () => {
    await hook.result.current.submit();
    await hook.result.current.submit({ ...item(), canWrite: false }, input);
    await hook.result.current.submit({ ...item(), id: safetyActor }, input);
    await hook.result.current.submit(item(), { ...input, note: '' });
  });
  expect(f.changeSafety).not.toHaveBeenCalled();
  expect(hook.result.current.uncertain).toBe(false);
});
it.each([400, 401, 403, 404, 409, 422])(
  'clears definitive rejection %s, requiring a current read',
  async (status) => {
    const f = fixture();
    f.changeSafety.mockRejectedValueOnce(Object.assign(Error('Synthetic denial'), { status }));
    const hook = f.mount();
    await act(async () => {
      await hook.result.current.submit(item(), input);
    });
    expect(hook.result.current.blocked).toBe(true);
    expect(hook.result.current.uncertain).toBe(false);
    expect(hook.result.current.refreshed(undefined)).toBe(false);
    await act(async () => {
      await hook.result.current.submit(item(), input);
    });
    expect(f.changeSafety).toHaveBeenCalledTimes(1);
    act(() => {
      expect(hook.result.current.refreshed(item())).toBe(true);
    });
    expect(hook.result.current.blocked).toBe(false);
    hook.unmount();
    expect(f.mount().result.current.uncertain).toBe(false);
  },
);
it('never carries uncertain work into another record or employee session', async () => {
  const f = fixture();
  f.changeSafety.mockRejectedValueOnce(Error('Synthetic lost acknowledgement'));
  const hook = f.mount();
  await act(async () => {
    await hook.result.current.submit(item(), input);
  });
  expect(f.mount(safetyActor).result.current.uncertain).toBe(false);
  f.state.session = { ...f.state.session, epoch: 'two' };
  await act(async () => {
    await hook.result.current.submit();
  });
  expect(f.changeSafety).toHaveBeenCalledTimes(1);
  expect(f.mount().result.current.uncertain).toBe(false);
});
it('does not relabel a confirmed command as unconfirmed when reconciliation fails', async () => {
  const f = fixture();
  vi.spyOn(f.cache, 'invalidateQueries').mockRejectedValue(Error('Synthetic read failure'));
  const hook = f.mount();
  await act(async () => {
    expect(await hook.result.current.submit(item(), input)).toBe(true);
  });
  expect(hook.result.current.uncertain).toBe(false);
  expect(hook.result.current.message).toBe('Action recorded. Current case requested.');
  hook.unmount();
  expect(f.mount().result.current.uncertain).toBe(false);
});
it('retains an in-flight intent after navigation and fences a late acknowledgement', async () => {
  const f = fixture();
  let finish!: () => void;
  f.changeSafety.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ id: safetyId, revision: 2 });
      }),
  );
  const hook = f.mount();
  let operation: Promise<unknown>;
  act(() => {
    operation = hook.result.current.submit(item(), input);
  });
  await waitFor(() => expect(f.changeSafety).toHaveBeenCalledTimes(1));
  await act(async () => {
    await hook.result.current.submit(item(), input);
  });
  expect(f.changeSafety).toHaveBeenCalledTimes(1);
  hook.unmount();
  await act(async () => {
    finish();
    await operation;
  });
  const next = f.mount();
  expect(next.result.current.uncertain).toBe(true);
  await act(async () => {
    await next.result.current.submit();
  });
  expect(f.changeSafety.mock.calls[1]![0]).toBe(f.changeSafety.mock.calls[0]![0]);
});
