import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useActionIntent } from '../../hooks/useActionIntent';
import { isPersistedQueryKey } from '../../lib/queryPersistence';

let mockUser = 'self',
  mockEpoch = 0;
jest.mock('../../stores/useAuthStore', () => ({
  useAuthStore: (select: (state: { session: { user: { id: string } } }) => unknown) =>
    select({ session: { user: { id: mockUser } } }),
  captureProfileAccount: () => {
    const userId = mockUser,
      epoch = mockEpoch;
    return { userId, isCurrent: () => mockUser === userId && mockEpoch === epoch };
  },
}));
let client: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const setup = () =>
  renderHook(() => useActionIntent<{ text: string; options?: string[] }>('test'), { wrapper });
beforeEach(() => {
  mockUser = 'self';
  mockEpoch = 0;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  notifyManager.setScheduler((fn) => fn());
});
afterEach(() => client.clear());

test('retains a frozen original and key across remount; only an explicit identical retry sends', async () => {
  const send = jest
    .fn()
    .mockRejectedValueOnce(new Error('Lost response'))
    .mockResolvedValueOnce('saved');
  const first = setup();
  const input = { text: 'original', options: ['one'] };
  await act(async () => {
    await expect(first.result.current.run(input, send)).rejects.toThrow('Lost response');
  });
  input.text = 'edited';
  input.options.push('two');
  first.unmount();
  const next = setup();
  expect(next.result.current.pendingInput).toEqual({ text: 'original', options: ['one'] });
  expect(Object.isFrozen(next.result.current.pendingInput?.options)).toBe(true);
  expect(next.result.current.uncertain).toBe(true);
  await act(async () => {
    await expect(next.result.current.run(input, send)).rejects.toThrow('Retry the original');
  });
  expect(send).toHaveBeenCalledTimes(1);
  await act(async () => {
    await next.result.current.run(next.result.current.pendingInput!, send);
  });
  expect(send.mock.calls[1][0]).toBe(send.mock.calls[0][0]);
  expect(send.mock.calls[1][1]).toBe(send.mock.calls[0][1]);
  await waitFor(() => expect(next.result.current.locked).toBe(false));
  expect(isPersistedQueryKey(['actionIntent', 'self', 'test'])).toBe(false);
});

test('blocks rapid duplicate taps before a render and releases a definitive first rejection', async () => {
  let reject!: (error: unknown) => void;
  const send = jest.fn(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      }),
  );
  const hook = setup();
  await act(async () => {
    const first = hook.result.current.run({ text: 'one' }, send);
    const rejected = expect(first).rejects.toEqual({ code: '23514' });
    await expect(hook.result.current.run({ text: 'two' }, send)).rejects.toThrow(
      'already in progress',
    );
    reject({ code: '23514' });
    await rejected;
  });
  expect(send).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(hook.result.current.locked).toBe(false));
});

test('a later rejection cannot prove a previously uncertain write did not commit', async () => {
  const hook = setup();
  const send = jest
    .fn()
    .mockRejectedValueOnce(new Error('timeout'))
    .mockRejectedValueOnce({ code: '42501' });
  await act(async () => {
    await hook.result.current.run({ text: 'one' }, send).catch(() => {});
  });
  await act(async () => {
    await hook.result.current.run({ text: 'one' }, send).catch(() => {});
  });
  expect(hook.result.current.uncertain).toBe(true);
});

test('identical concurrent taps await one command and its fenced result', async () => {
  const hook = setup();
  let complete!: (value: string) => void;
  const send = jest.fn(
    () =>
      new Promise<string>((resolve) => {
        complete = resolve;
      }),
  );
  await act(async () => {
    const first = hook.result.current.run({ text: 'one' }, send);
    const second = hook.result.current.run({ text: 'one' }, send);
    await Promise.resolve();
    expect(send).toHaveBeenCalledTimes(1);
    complete('saved');
    expect(await Promise.all([first, second])).toEqual(['saved', 'saved']);
  });
  expect(hook.result.current.locked).toBe(false);
  hook.unmount();
  expect(client.getQueryData(['actionIntent', 'self', 'test'])).toBeUndefined();
});

test('completion after unmount does not retain an empty recovery cache', async () => {
  const hook = setup();
  let complete!: (value: string) => void;
  await act(async () => {
    const work = hook.result.current.run(
      { text: 'one' },
      () =>
        new Promise<string>((resolve) => {
          complete = resolve;
        }),
    );
    await Promise.resolve();
    hook.unmount();
    complete('saved');
    await work;
  });
  expect(client.getQueryData(['actionIntent', 'self', 'test'])).toBeUndefined();
});

test('logout and return to the same account fences late completion and clears visible recovery', async () => {
  const hook = setup();
  let resolve!: (value: string) => void;
  const send = jest.fn(
    () =>
      new Promise<string>((done) => {
        resolve = done;
      }),
  );
  await act(async () => {
    const work = hook.result.current.run({ text: 'private' }, send);
    const rejected = expect(work).rejects.toThrow('account changed');
    await Promise.resolve();
    mockEpoch += 1;
    resolve('saved');
    await rejected;
  });
  hook.rerender({});
  expect(hook.result.current.pendingInput).toBeUndefined();
});
