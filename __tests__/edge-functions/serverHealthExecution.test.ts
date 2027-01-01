import { captureServerHealth } from '../../supabase/functions/operational-health/server-health';
import { isServerHealthRequest, projectServerHealth, serverHealthUrl } from '../../supabase/functions/_shared/server-health-contract';

const at = Date.parse('2026-12-31T22:50:00Z');
const config = { enabled: 'true', snapshotEnabled: 'true', environment: 'staging',
  supabaseUrl: 'https://ohrcupagdoilkwhecict.supabase.co', token: 'synthetic-read' };
const sample = { result: [{ lane: 'sign_in', outcome: 'rejected', count: 1, last_at: '2026-12-31T22:48:00.000', private: 'excluded' }] };
const record = jest.fn(async (_args: { p_observation: Record<string, unknown> }) => ({ data: true }));
const upstream = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
beforeEach(() => { record.mockClear(); upstream.mockReset().mockRejectedValue(Error('Unmocked request denied')); });
afterEach(() => jest.useRealTimers());

test('stores only bounded projected outcomes once and rejects altered egress', async () => {
  upstream.mockResolvedValue(Response.json(sample));
  expect(await captureServerHealth(config, record, upstream, () => at)).toBe(true);
  expect(record).toHaveBeenCalledTimes(1);
  expect(record.mock.calls[0][0].p_observation).toEqual(projectServerHealth(sample, at));
  expect(JSON.stringify(record.mock.calls)).not.toContain('excluded');
  const request = new Request(serverHealthUrl(at), { headers: { authorization: 'Bearer synthetic-read' } });
  expect(isServerHealthRequest(request, config.token, at)).toBe(true);
  expect(isServerHealthRequest(request, 'wrong', at)).toBe(false);
  expect(isServerHealthRequest(request, config.token, at + 180000)).toBe(false);
  expect(isServerHealthRequest(new Request(request.url + '&extra=true', request), config.token, at)).toBe(false);
  for (const value of [null, {}, { result: [null] }, { result: Array(26).fill(sample.result[0]) },
    { result: [sample.result[0], sample.result[0]] }, { result: [{ ...sample.result[0], last_at: 'invalid' }] }])
    expect(() => projectServerHealth(value, at)).toThrow();
});

test.each([{ enabled: 'false' }, { environment: 'production' }, { snapshotEnabled: 'false' },
  { supabaseUrl: 'https://other.invalid' }])('disabled and mixed bindings perform no I/O: %j', async patch => {
  expect(await captureServerHealth({ ...config, ...patch }, record, upstream)).toBe(false);
  expect(record).not.toHaveBeenCalled(); expect(upstream).not.toHaveBeenCalled();
});

test('provider errors, missing credentials and malformed bodies store unavailable, never success', async () => {
  for (const [status, failure] of [[401, 'access_denied'], [403, 'access_denied'], [429, 'rate_limited'], [500, 'provider_error']] as const) {
    upstream.mockResolvedValueOnce(new Response('private', { status }));
    expect(await captureServerHealth(config, record, upstream, () => at)).toBe(true);
    expect(record.mock.lastCall?.[0].p_observation).toMatchObject({ status: 'unavailable', failure });
  }
  for (const response of [new Response(null), new Response('{'), new Response('x'.repeat(16385))]) {
    upstream.mockResolvedValueOnce(response);
    expect(await captureServerHealth(config, record, upstream, () => at)).toBe(true);
    expect(record.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'invalid_response' });
  }
  expect(await captureServerHealth(config, record, upstream, () => at)).toBe(true);
  expect(record.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'network' });
  await captureServerHealth({ ...config, token: undefined }, record, upstream, () => at);
  expect(record.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'configuration' });
  expect(JSON.stringify(record.mock.calls)).not.toContain('private');
});

test('header and body deadlines cancel reads and cannot record a late success', async () => {
  jest.useFakeTimers();
  let release!: (response: Response) => void;
  upstream.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const headers = captureServerHealth(config, record, upstream, () => at);
  await jest.advanceTimersByTimeAsync(5000);
  expect(await headers).toBe(true);
  expect(record.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'timeout', phase: 'headers' });
  release(Response.json(sample)); await jest.advanceTimersByTimeAsync(0);
  expect(record).toHaveBeenCalledTimes(1);
  let finish!: (value: ReadableStreamReadResult<Uint8Array>) => void;
  const cancel = jest.fn(async () => { finish({ done: true, value: undefined }); });
  upstream.mockResolvedValueOnce({ status: 200, body: { getReader: () => ({ cancel,
    read: () => new Promise<ReadableStreamReadResult<Uint8Array>>(resolve => { finish = resolve; }),
  }) } } as unknown as Response);
  const body = captureServerHealth(config, record, upstream, () => at);
  await jest.advanceTimersByTimeAsync(5000);
  expect(await body).toBe(true); expect(cancel).toHaveBeenCalled();
  expect(record.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'timeout', phase: 'body' });
  expect(record).toHaveBeenCalledTimes(2);
});

test('uncertain, rejected and timed-out writes are never replayed', async () => {
  upstream.mockImplementation(async () => Response.json({ result: [] }));
  for (const result of [{ error: 'private' }, { data: false }]) {
    const store = jest.fn(async () => result);
    expect(await captureServerHealth(config, store, upstream)).toBe(false);
    expect(store).toHaveBeenCalledTimes(1);
  }
  expect(await captureServerHealth(config, () => Promise.reject(Error('private')), upstream)).toBe(false);
  expect(await captureServerHealth(config, () => { throw Error('private'); }, upstream)).toBe(false);
  jest.useFakeTimers();
  let finish!: (value: { data: boolean }) => void;
  const store = jest.fn(() => new Promise<{ data: boolean }>(resolve => { finish = resolve; }));
  const pending = captureServerHealth(config, store, upstream);
  await jest.advanceTimersByTimeAsync(1500);
  expect(await pending).toBe(false);
  finish({ data: true }); await jest.advanceTimersByTimeAsync(0);
  expect(store).toHaveBeenCalledTimes(1);
});

test('body cleanup failures cannot mask the original provider or parsing result', async () => {
  const cancel = jest.fn(async () => { throw Error('Cleanup failed'); });
  upstream.mockResolvedValueOnce({ status: 403, body: { cancel } } as unknown as Response);
  expect(await captureServerHealth(config, record, upstream, () => at)).toBe(true);
  expect(record.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'access_denied' });
  upstream.mockResolvedValueOnce({ status: 200, body: { getReader: () => ({ cancel,
    read: async () => ({ done: true }),
  }) } } as unknown as Response);
  expect(await captureServerHealth(config, record, upstream, () => at)).toBe(true);
  expect(record.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'invalid_response' });
  expect(cancel).toHaveBeenCalledTimes(2); expect(record).toHaveBeenCalledTimes(2);
});
