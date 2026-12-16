import { act, renderHook } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { ModerationInput } from '@doji/portal-data/moderation-command';
import { appealId, decisionId, moderatorId } from '../../../../tests/moderation-fixture';
import { useModerationCommand } from './useModerationCommand';

const caches: QueryClient[] = [];
const input = {
  kind: 'appeal',
  id: appealId,
  action: 'uphold',
  decisionId,
  reason: 'Independent synthetic appeal assessment',
  restricted: false,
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
  const state = { session: { realm: 'employee', subject: moderatorId, epoch: 'one' }, cache };
  const moderate = vi
    .fn<(value: ModerationInput, signal: AbortSignal) => Promise<unknown>>()
    .mockResolvedValue({});
  const controller = { getSnapshot: () => state, moderate } as unknown as EmployeeSessionController;
  const mount = (id = appealId) =>
    renderHook(() => useModerationCommand(controller, 'appeal:' + id));
  return { cache, state, moderate, mount };
}

it('retains the exact appeal decision across navigation and never retries from a read', async () => {
  const f = fixture();
  f.moderate.mockRejectedValueOnce(Error('Synthetic lost acknowledgement'));
  const first = f.mount();
  await act(async () => {
    await first.result.current.submit(input);
  });
  expect(first.result.current.uncertain).toBe(true);
  const intent = f.moderate.mock.calls[0]![0];
  expect(Object.isFrozen(intent)).toBe(true);
  first.unmount();
  const next = f.mount();
  expect(next.result.current.uncertain).toBe(true);
  expect(next.result.current.refreshed()).toBe(false);
  expect(f.moderate).toHaveBeenCalledTimes(1);
  await act(async () => {
    await next.result.current.submit({ ...input, action: 'reverse' });
  });
  expect(f.moderate.mock.calls[1]![0]).toBe(intent);
  expect(next.result.current.uncertain).toBe(false);
  next.unmount();
  expect(f.mount().result.current.uncertain).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});

it('retains an interrupted decision after unmount even when its response arrives late', async () => {
  const f = fixture();
  let finish!: () => void;
  f.moderate.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({});
      }),
  );
  const first = f.mount();
  let request!: Promise<unknown>;
  await act(async () => {
    request = first.result.current.submit(input);
  });
  const intent = f.moderate.mock.calls[0]![0];
  first.unmount();
  expect(f.moderate.mock.calls[0]![1].aborted).toBe(true);
  await act(async () => {
    finish();
    await request;
  });
  const next = f.mount();
  expect(next.result.current.uncertain).toBe(true);
  await act(async () => {
    await next.result.current.submit();
  });
  expect(f.moderate.mock.calls[1]![0]).toBe(intent);
});

it.each([400, 401, 403, 404, 409, 422])(
  'does not retry a definitive %s rejection',
  async (status) => {
    const f = fixture();
    f.moderate.mockRejectedValueOnce(Object.assign(Error('Synthetic rejection'), { status }));
    const first = f.mount();
    await act(async () => {
      await first.result.current.submit(input);
    });
    expect(first.result.current.blocked).toBe(true);
    expect(first.result.current.uncertain).toBe(false);
    await act(async () => {
      await first.result.current.submit();
    });
    expect(f.moderate).toHaveBeenCalledTimes(1);
    first.unmount();
    expect(f.mount().result.current.uncertain).toBe(false);
  },
);

it('does not carry protected intent into another case or a new login epoch', async () => {
  const f = fixture();
  f.moderate.mockRejectedValueOnce(Error('Synthetic lost acknowledgement'));
  const first = f.mount();
  await act(async () => {
    await first.result.current.submit(input);
  });
  expect(f.mount(decisionId).result.current.uncertain).toBe(false);
  f.state.session = { ...f.state.session, epoch: 'two' };
  await act(async () => {
    await first.result.current.submit();
  });
  expect(f.moderate).toHaveBeenCalledTimes(1);
  expect(f.mount().result.current.uncertain).toBe(false);
});

it('keeps a confirmed decision confirmed when the subsequent read fails', async () => {
  const f = fixture();
  vi.spyOn(f.cache, 'invalidateQueries').mockRejectedValue(Error('Synthetic read failure'));
  const first = f.mount();
  await act(async () => {
    await first.result.current.submit(input);
  });
  expect(first.result.current.completed).toBe(1);
  expect(first.result.current.uncertain).toBe(false);
  first.unmount();
  const next = f.mount();
  await act(async () => {
    await next.result.current.submit();
  });
  expect(f.moderate).toHaveBeenCalledTimes(1);
});
