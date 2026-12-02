import { focusManager, onlineManager, QueryCache, QueryClient, QueryObserver } from '@tanstack/react-query';
import { createNativeReadLifecycle } from '../../lib/nativeReadLifecycle';
import { runAbortableQuery } from '../../lib/requestSignal';
import { isServerRead, reconcileAppQueries } from '../../lib/reconcileQueries';

jest.mock('../../lib/memberReadDiagnostics', () => ({ beginReadDiagnostics: jest.fn(), finishReadDiagnostics: jest.fn(), inheritReadDiagnostics: jest.fn() }));

const roots = ['badges', 'badgeCategories', 'badgeTiers'];
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
let client: QueryClient;
let lifecycle: ReturnType<typeof createNativeReadLifecycle>;
const stops: (() => void)[] = [];
const terminalError = jest.fn();
beforeEach(() => {
  jest.useFakeTimers(); jest.clearAllMocks();
  onlineManager.setOnline(true); focusManager.setFocused(true);
  client = new QueryClient({ queryCache: new QueryCache({ onError: terminalError }), defaultOptions: {
    queries: { retry: false, gcTime: Infinity, staleTime: Infinity, refetchOnReconnect: false, refetchOnWindowFocus: false },
  } });
  client.mount();
  lifecycle = createNativeReadLifecycle(client, { active: true, isAdmin: false, isBanned: false,
    userId: 'synthetic', isCurrent: () => true, refreshProfile: jest.fn() });
});
afterEach(() => {
  lifecycle.dispose(); stops.splice(0).forEach(stop => stop()); client.unmount(); client.clear();
  onlineManager.setOnline(true); focusManager.setFocused(undefined); jest.useRealTimers();
});
function observe(root: string, queryFn: (context: { signal: AbortSignal }) => Promise<unknown>) {
  const observer = new QueryObserver(client, { queryKey: [root], queryFn });
  stops.push(observer.subscribe(() => {}));
  return observer;
}

test.each(roots)('%s cancels a stalled read and resumes once without stale results or false timeout', async root => {
  expect(isServerRead({ queryKey: [root] })).toBe(true);
  let oldSignal!: AbortSignal;
  let finishOld!: (value: { error: null; data: string[] }) => void;
  let attempt = 0;
  const read = jest.fn(({ signal }: { signal: AbortSignal }) => runAbortableQuery({
    abortSignal: requestSignal => {
      if (++attempt > 1) return Promise.resolve({ error: null, data: ['fresh'] });
      oldSignal = requestSignal;
      return new Promise<{ error: null; data: string[] }>(resolve => { finishOld = resolve; });
    },
  }, signal));
  observe(root, read);
  await flush();
  lifecycle.appState('background');
  await flush();
  expect(oldSignal.aborted).toBe(true);
  await jest.advanceTimersByTimeAsync(41_000);
  expect(terminalError).not.toHaveBeenCalled();
  lifecycle.appState('active');
  await flush();
  expect(read).toHaveBeenCalledTimes(2);
  expect(client.getQueryData([root])).toEqual({ error: null, data: ['fresh'] });
  finishOld({ error: null, data: ['obsolete'] }); await flush();
  expect(client.getQueryData([root])).toEqual({ error: null, data: ['fresh'] });
  expect(terminalError).not.toHaveBeenCalled();
  lifecycle.appState('background'); lifecycle.appState('active'); await flush();
  expect(read).toHaveBeenCalledTimes(2);
});

test.each(roots)('%s keeps successful Infinity cache and honors explicit invalidation', async root => {
  client.setQueryData([root], ['cached']);
  const read = jest.fn(async () => ['fresh']); observe(root, read);
  lifecycle.appState('background'); lifecycle.appState('active'); await flush();
  expect(read).not.toHaveBeenCalled();
  expect(client.getQueryState([root])?.isInvalidated).toBe(false);
  lifecycle.appState('background');
  await client.invalidateQueries({ queryKey: [root], refetchType: 'none' });
  lifecycle.appState('active'); await flush();
  expect(read).toHaveBeenCalledTimes(1);
  expect(client.getQueryData([root])).toEqual(['fresh']);
});

test('failed catalogue with retained data is recovered; inactive empty catalogue is only invalidated', async () => {
  client.setQueryData(['badges'], ['cached']);
  const read = jest.fn().mockRejectedValueOnce(new Error('synthetic failure')).mockResolvedValue(['fresh']);
  const observer = observe('badges', read);
  await observer.refetch();
  expect(terminalError).toHaveBeenCalledTimes(1);
  expect(client.getQueryData(['badges'])).toEqual(['cached']);
  const hidden = jest.fn(async () => ['hidden']);
  client.getQueryCache().build(client, { queryKey: ['badgeTiers'], queryFn: hidden });
  await reconcileAppQueries(client, { force: true });
  expect(read).toHaveBeenCalledTimes(2);
  expect(client.getQueryData(['badges'])).toEqual(['fresh']);
  expect(hidden).not.toHaveBeenCalled();
  expect(client.getQueryState(['badgeTiers'])?.isInvalidated).toBe(true);
});

test('catalogue mounted while offline waits for the existing reconnect, with no polling', async () => {
  lifecycle.network({ isConnected: false });
  const read = jest.fn(async () => ['fresh']); observe('badgeCategories', read);
  await jest.advanceTimersByTimeAsync(60_000);
  expect(read).not.toHaveBeenCalled();
  lifecycle.network({ isConnected: true }); await flush();
  expect(read).toHaveBeenCalledTimes(1);
});
