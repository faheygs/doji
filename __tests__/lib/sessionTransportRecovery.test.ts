import { createClient } from '@supabase/supabase-js';
import { boundedSupabaseFetch } from '../../lib/supabaseFetch';

const originalFetch = global.fetch;
const originalController = global.AbortController;
const NativeAbortController = require('abort-controller').AbortController;

beforeEach(() => {
  jest.useFakeTimers();
  global.AbortController = NativeAbortController;
});
afterEach(() => {
  global.fetch = originalFetch;
  global.AbortController = originalController;
  jest.useRealTimers();
});

test('an unresponsive native cancellation cannot hold the auth transport forever', async () => {
  let signal!: AbortSignal;
  global.fetch = jest.fn((_input, init) => {
    signal = init!.signal!;
    return new Promise<Response>(() => {});
  });
  const settled = jest.fn();
  void boundedSupabaseFetch('https://test.supabase.co/auth/v1/token').then(settled, settled);
  await jest.advanceTimersByTimeAsync(15_000);
  expect(signal.aborted).toBe(true);
  expect(settled).toHaveBeenCalledWith(expect.objectContaining({ name: 'TimeoutError', abortSource: 'deadline', boundary: 'response_headers' }));
  expect(global.fetch).toHaveBeenCalledTimes(1);
});

test('a stalled Auth response body settles and a later sign-in recovers', async () => {
  let signal!: AbortSignal;
  let release!: (text: string) => void;
  const lateBody = new Promise<string>((resolve) => {
    release = resolve;
  });
  global.fetch = jest
    .fn()
    .mockImplementationOnce(async (_input, init) => {
      signal = init.signal;
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        statusText: 'OK',
        text: () => lateBody,
        json: async () => JSON.parse(await lateBody),
      };
    })
    .mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: 'synthetic',
          refresh_token: 'synthetic',
          expires_in: 3600,
          user: { id: 'synthetic-member' },
        }),
        { status: 200 },
      ),
    );
  const client = createClient('https://test.supabase.co', 'synthetic', {
    global: { fetch: boundedSupabaseFetch },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const settled = jest.fn();
  const first = client.auth.signInWithPassword({
    email: 'synthetic@example.invalid',
    password: 'synthetic',
  });
  void first.then(settled);
  await jest.advanceTimersByTimeAsync(15_000);
  expect(settled).toHaveBeenCalledWith(
    expect.objectContaining({
      error: expect.objectContaining({ name: 'AuthRetryableFetchError' }),
    }),
  );
  expect(signal.aborted).toBe(true);
  const second = await client.auth.signInWithPassword({
    email: 'synthetic@example.invalid',
    password: 'synthetic',
  });
  expect(second.error).toBeNull();
  expect(second.data.user?.id).toBe('synthetic-member');
  release(JSON.stringify({ user: { id: 'obsolete' } }));
  await jest.advanceTimersByTimeAsync(0);
  expect(settled).toHaveBeenCalledTimes(1);
  expect((await client.auth.getSession()).data.session?.user.id).toBe('synthetic-member');
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(jest.getTimerCount()).toBe(0);
});

test('a stalled refresh releases queued session reads without deleting the saved session', async () => {
  const sessionBody = JSON.stringify({
    access_token: 'synthetic',
    refresh_token: 'synthetic-refresh',
    expires_in: 3600,
    user: { id: 'synthetic-member' },
  });
  global.fetch = jest
    .fn()
    .mockImplementation(async () => new Response(sessionBody, { status: 200 }));
  const client = createClient('https://test.supabase.co', 'synthetic', {
    global: { fetch: boundedSupabaseFetch },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  await client.auth.signInWithPassword({
    email: 'synthetic@example.invalid',
    password: 'synthetic',
  });
  // Both SDK-owned refresh attempts stall after headers. No real network is used.
  global.fetch = jest
    .fn()
    .mockImplementation(async () => ({
      status: 200,
      headers: new Headers(),
      text: () => new Promise<string>(() => {}),
      json: () => new Promise(() => {}),
    }));
  const renewed = jest.fn();
  const queued = jest.fn();
  void client.auth.refreshSession().then(renewed);
  await jest.advanceTimersByTimeAsync(1);
  void client.auth.getSession().then(queued);
  await jest.advanceTimersByTimeAsync(31_000);
  expect(renewed).toHaveBeenCalledWith(
    expect.objectContaining({
      error: expect.objectContaining({ name: 'AuthRetryableFetchError' }),
    }),
  );
  expect(queued).toHaveBeenCalledWith(
    expect.objectContaining({
      data: { session: expect.objectContaining({ access_token: 'synthetic' }) },
      error: null,
    }),
  );
  expect(global.fetch).toHaveBeenCalledTimes(2);
  global.fetch = jest
    .fn()
    .mockImplementation(async () => new Response(sessionBody, { status: 200 }));
  expect((await client.auth.refreshSession()).error).toBeNull();
  expect(jest.getTimerCount()).toBe(0);
});

test('the installed refresh retry recovers queued reads after one body deadline without another sign-in', async () => {
  const body = JSON.stringify({ access_token: 'synthetic', refresh_token: 'synthetic-refresh',
    expires_in: 3600, user: { id: 'synthetic-member' } });
  global.fetch = jest.fn(async () => new Response(body, { status: 200 }));
  const client = createClient('https://test.supabase.co', 'synthetic', {
    global: { fetch: boundedSupabaseFetch },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  await client.auth.signInWithPassword({ email: 'synthetic@example.invalid', password: 'synthetic' });
  const events: string[] = [];
  const subscription = client.auth.onAuthStateChange(event => { events.push(event); }).data.subscription;
  let release!: (value: string) => void;
  global.fetch = jest.fn().mockResolvedValueOnce({ status: 200, headers: new Headers(),
    text: () => new Promise<string>(resolve => { release = resolve; }) })
    .mockImplementation(async () => new Response(body, { status: 200 }));
  const refreshed = jest.fn(), queued = jest.fn();
  void client.auth.refreshSession().then(refreshed);
  await jest.advanceTimersByTimeAsync(1);
  void client.auth.getSession().then(queued);
  await jest.advanceTimersByTimeAsync(16000);
  expect(refreshed).toHaveBeenCalledWith(expect.objectContaining({ error: null }));
  expect(queued).toHaveBeenCalledWith(expect.objectContaining({ error: null,
    data: { session: expect.objectContaining({ user: { id: 'synthetic-member' } }) } }));
  expect(global.fetch).toHaveBeenCalledTimes(2);
  for (const [url] of jest.mocked(global.fetch).mock.calls) expect(String(url)).toContain('grant_type=refresh_token');
  expect(events.filter(event => event === 'TOKEN_REFRESHED')).toHaveLength(1);
  expect(events).not.toContain('SIGNED_OUT');
  release(JSON.stringify({ user: { id: 'obsolete' } }));
  await jest.advanceTimersByTimeAsync(0);
  expect((await client.auth.getSession()).data.session?.user.id).toBe('synthetic-member');
  subscription.unsubscribe();
  expect(jest.getTimerCount()).toBe(0);
});

test('Auth rejection keeps its status and error body without an automatic sign-in retry', async () => {
  global.fetch = jest.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        error_code: 'invalid_credentials',
        msg: 'Invalid login credentials',
      }),
      { status: 400 },
    ),
  );
  const client = createClient('https://test.supabase.co', 'synthetic', {
    global: { fetch: boundedSupabaseFetch },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const result = await client.auth.signInWithPassword({
    email: 'synthetic@example.invalid',
    password: 'synthetic',
  });
  expect(result.error).toMatchObject({
    status: 400,
    code: 'invalid_credentials',
    message: 'Invalid login credentials',
  });
  expect(result.data.session).toBeNull();
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

test('non-Auth responses retain their original streaming body and metadata', async () => {
  const response = new Response('synthetic');
  const read = jest.spyOn(response, 'text');
  global.fetch = jest.fn().mockResolvedValue(response);
  expect(await boundedSupabaseFetch('https://test.supabase.co/storage/v1/object/synthetic')).toBe(
    response,
  );
  expect(read).not.toHaveBeenCalled();
  expect(jest.getTimerCount()).toBe(0);
});

test.each(['headers', 'body'] as const)(
  'foreground return rejects expired Auth %s before suspended timers run',
  async (phase) => {
    let release!: () => void;
    const paused = new Promise<void>((resolve) => {
      release = resolve;
    });
    let signal!: AbortSignal;
    global.fetch = jest.fn(async (_input, init) => {
      signal = init!.signal!;
      if (phase === 'headers') await paused;
      return {
        status: 200,
        headers: new Headers(),
        statusText: 'OK',
        text: async () => {
          if (phase === 'body') await paused;
          return '{"access_token":"obsolete"}';
        },
      } as Response;
    });
    const result = boundedSupabaseFetch('https://test.supabase.co/auth/v1/token');
    // Mobile suspension advances wall time without giving JS timer callbacks a turn.
    await Promise.resolve();
    jest.setSystemTime(Date.now() + 20_000);
    release();
    await expect(result).rejects.toMatchObject({ name: 'TimeoutError', abortSource: 'deadline' });
    expect(signal.aborted).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  },
);
