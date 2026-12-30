import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { focusManager, onlineManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { useManualRefresh } from '../../hooks/useManualRefresh';

beforeEach(() => {
  jest.useFakeTimers();
  onlineManager.setOnline(true);
  focusManager.setFocused(true);
});
afterEach(() => { onlineManager.setOnline(true); focusManager.setFocused(true); jest.useRealTimers(); });

test('offline gestures do not start or enqueue reads', async () => {
  onlineManager.setOnline(false);
  const read = jest.fn();
  const { result } = renderHook(() => useManualRefresh(read));
  await act(async () => result.current.handleRefresh());
  expect(read).not.toHaveBeenCalled();
  expect(result.current.refreshing).toBe(false);
});

test.each(['offline', 'background'] as const)('%s ends a gesture without waiting for the read', async (reason) => {
  let resolve!: () => void;
  const read = jest.fn(() => new Promise<void>(done => { resolve = done; }));
  const { result } = renderHook(() => useManualRefresh(read));
  let gesture!: Promise<void>;
  await act(async () => { gesture = result.current.handleRefresh(); });
  expect(result.current.refreshing).toBe(true);
  await act(async () => {
    if (reason === 'offline') onlineManager.setOnline(false);
    else focusManager.setFocused(false);
  });
  await gesture;
  expect(result.current.refreshing).toBe(false);
  await act(async () => {
    onlineManager.setOnline(true); focusManager.setFocused(true);
    await result.current.handleRefresh();
  });
  expect(read).toHaveBeenCalledTimes(1);
  await act(async () => resolve());
  expect(result.current.refreshing).toBe(false);
});

test('bounds slow progress, joins existing work and admits a later gesture only after settlement', async () => {
  let resolve!: () => void;
  const read = jest.fn(() => new Promise<void>(done => { resolve = done; }));
  const { result } = renderHook(() => useManualRefresh(read));
  let gesture!: Promise<void>;
  await act(async () => { gesture = result.current.handleRefresh(); });
  await act(async () => { await result.current.handleRefresh(); await jest.advanceTimersByTimeAsync(2_500); });
  await gesture;
  expect(result.current.refreshing).toBe(false);
  expect(read).toHaveBeenCalledTimes(1);
  await act(async () => resolve());
  read.mockImplementationOnce(async () => {});
  await act(async () => result.current.handleRefresh());
  expect(read).toHaveBeenCalledTimes(2);
  expect(read).toHaveBeenLastCalledWith({ cancelRefetch: false });
});

test('rejection settles the gesture and unmount clears its presentation timer', async () => {
  const read = jest.fn().mockRejectedValueOnce(new Error('synthetic failed read'))
    .mockImplementationOnce(() => new Promise(() => {}));
  const { result, unmount } = renderHook(() => useManualRefresh(read));
  await act(async () => result.current.handleRefresh());
  expect(result.current.refreshing).toBe(false);
  let gesture!: Promise<void>;
  await act(async () => { gesture = result.current.handleRefresh(); });
  const timers = jest.getTimerCount();
  unmount();
  await gesture;
  expect(jest.getTimerCount()).toBeLessThan(timers);
});

test('real paused query keeps its cached rows and reconnects without another gesture', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(['offline-fixture'], ['saved']);
  onlineManager.setOnline(false);
  const read = jest.fn(async () => ['recovered']);
  const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result, unmount } = renderHook(() => {
    const query = useQuery({ queryKey: ['offline-fixture'], queryFn: read });
    return { query, ...useManualRefresh(query.refetch) };
  }, { wrapper });
  expect(result.current.query.data).toEqual(['saved']);
  expect(result.current.query.isPaused).toBe(true);
  await act(async () => result.current.handleRefresh());
  expect(result.current.refreshing).toBe(false);
  expect(read).not.toHaveBeenCalled();
  await act(async () => { onlineManager.setOnline(true); await jest.advanceTimersByTimeAsync(5); });
  expect(result.current.query.data).toEqual(['recovered']);
  expect(read).toHaveBeenCalledTimes(1);
  unmount(); client.clear();
});
