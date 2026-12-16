import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { IdeaInput } from '@doji/portal-data/idea-command';
import { ideaId, ideaActor, ideaFixture } from '../../../../tests/idea-fixture';
import { useIdeaCommand } from './useIdeaCommand';

const caches: QueryClient[] = [];
const input = {
  id: ideaId,
  action: 'approved',
  reason: 'Synthetic reviewed prompt.',
  version: ideaFixture().version,
  revision: 1,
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
  caches.splice(0).forEach((c) => c.clear());
  vi.unstubAllGlobals();
});
function fixture() {
  const cache = new QueryClient();
  caches.push(cache);
  const state = { session: { realm: 'employee', subject: ideaActor, epoch: 'one' }, cache };
  const reviewIdea = vi
    .fn<(input: IdeaInput, signal: AbortSignal) => Promise<unknown>>()
    .mockResolvedValue({});
  const controller = {
    getSnapshot: () => state,
    reviewIdea,
  } as unknown as EmployeeSessionController;
  const mount = (id = ideaId) => renderHook(() => useIdeaCommand(controller, id));
  return { state, cache, reviewIdea, mount };
}
it('retains an immutable decision across navigation and only retries explicitly', async () => {
  const f = fixture();
  f.reviewIdea.mockRejectedValueOnce(Error('Synthetic lost acknowledgement'));
  const first = f.mount();
  await act(async () => {
    await first.result.current.submit(input);
  });
  expect(first.result.current.uncertain).toBe(true);
  const intent = f.reviewIdea.mock.calls[0]![0];
  expect(Object.isFrozen(intent)).toBe(true);
  first.unmount();
  const second = f.mount();
  expect(second.result.current.uncertain).toBe(true);
  expect(second.result.current.refreshed()).toBe(false);
  expect(f.reviewIdea).toHaveBeenCalledTimes(1);
  await act(async () => {
    await second.result.current.submit();
  });
  expect(f.reviewIdea.mock.calls[1]![0]).toBe(intent);
  expect(second.result.current.uncertain).toBe(false);
  second.unmount();
  expect(f.mount().result.current.uncertain).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
it.each([403, 409, 422])(
  'clears definite rejection %s instead of offering a duplicate decision',
  async (status) => {
    const f = fixture();
    f.reviewIdea.mockRejectedValueOnce(Object.assign(Error('Synthetic denial'), { status }));
    const first = f.mount();
    await act(async () => {
      await first.result.current.submit(input);
    });
    expect(first.result.current.blocked).toBe(true);
    expect(first.result.current.uncertain).toBe(false);
    first.unmount();
    expect(f.mount().result.current.uncertain).toBe(false);
  },
);
it('fences switched sessions and never recovers a different record or login epoch', async () => {
  const f = fixture();
  f.reviewIdea.mockRejectedValueOnce(Error('Synthetic lost acknowledgement'));
  const first = f.mount();
  await act(async () => {
    await first.result.current.submit(input);
  });
  expect(f.mount('10000000-0000-4000-8000-000000000001').result.current.uncertain).toBe(false);
  f.state.session = { ...f.state.session, epoch: 'two' };
  await act(async () => {
    await first.result.current.submit();
  });
  expect(f.reviewIdea).toHaveBeenCalledTimes(1);
  expect(f.mount().result.current.uncertain).toBe(false);
});
it('does not turn a confirmed write into an uncertain retry when cache refresh fails', async () => {
  const f = fixture();
  vi.spyOn(f.cache, 'invalidateQueries').mockRejectedValue(Error('Synthetic cache failure'));
  const first = f.mount();
  await act(async () => {
    expect(await first.result.current.submit(input)).toBe(true);
  });
  expect(first.result.current.completed).toBe(1);
  expect(first.result.current.uncertain).toBe(false);
  first.unmount();
  expect(f.mount().result.current.uncertain).toBe(false);
});
it('keeps the same intent when navigation aborts an in-flight acknowledgement', async () => {
  const f = fixture();
  let finish!: () => void;
  f.reviewIdea.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({});
      }),
  );
  const first = f.mount();
  let operation: Promise<unknown>;
  act(() => {
    operation = first.result.current.submit(input);
  });
  await waitFor(() => expect(f.reviewIdea).toHaveBeenCalledTimes(1));
  first.unmount();
  await act(async () => {
    finish();
    await operation;
  });
  const next = f.mount();
  expect(next.result.current.uncertain).toBe(true);
  await act(async () => {
    await next.result.current.submit();
  });
  expect(f.reviewIdea.mock.calls[1]![0]).toEqual(f.reviewIdea.mock.calls[0]![0]);
});
