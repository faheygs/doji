import { captureGatewayHealth } from '../../supabase/functions/operational-health/gateway-health';
import { gatewayHealthEndpoint, gatewayHealthQuery, isGatewayHealthRequest, projectGatewayLane } from '../../supabase/functions/_shared/gateway-health-contract';

const at = Date.parse('2027-01-01T02:00:00Z');
const config = { enabled: 'true', snapshotEnabled: 'true', environment: 'staging',
  supabaseUrl: 'https://ohrcupagdoilkwhecict.supabase.co', token: 'synthetic-read' };
const empty = { success: true, errors: [], result: { calculations: ['count', 'total_ms', 'max_ms'].map(alias => ({ alias, aggregates: [] })) } };
const store = jest.fn(async (_args: { p_observation: Record<string, unknown> }) => ({ data: true }));
const upstream = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
beforeEach(() => { store.mockClear(); upstream.mockReset().mockRejectedValue(Error('Unmocked request denied')); });
afterEach(() => jest.useRealTimers());

test('only exact bounded Staging queries leave the collector', async () => {
  upstream.mockImplementation(async () => Response.json(empty));
  expect(await captureGatewayHealth(config, store, upstream, () => at)).toBe(true);
  expect(upstream).toHaveBeenCalledTimes(2); expect(store).toHaveBeenCalledTimes(1);
  expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ status: 'ready', rows: [
    { lane: 'gateway', count: 0, average_ms: null }, { lane: 'reads', count: 0, max_ms: null },
  ] });
  const request = (body: string, url = gatewayHealthEndpoint) => new Request(url, { method: 'POST',
    headers: { authorization: 'Bearer synthetic-read' }, body });
  for (const lane of ['gateway', 'reads'] as const) {
    const body = JSON.stringify(gatewayHealthQuery(lane, at));
    expect(await isGatewayHealthRequest(request(body), config.token, at)).toBe(true);
    expect(await isGatewayHealthRequest(request(body), 'wrong', at)).toBe(false);
    expect(await isGatewayHealthRequest(request(body), config.token, at + 60000)).toBe(false);
    expect(await isGatewayHealthRequest(request(body, gatewayHealthEndpoint + '?extra=true'), config.token, at)).toBe(false);
  }
  for (const body of ['{', '{}', 'x'.repeat(4097)]) expect(await isGatewayHealthRequest(request(body), config.token, at)).toBe(false);
});

test.each([{ enabled: 'false' }, { snapshotEnabled: 'false' }, { environment: 'production' },
  { supabaseUrl: 'https://other.invalid' }])('disabled or mixed bindings perform no I/O: %j', async patch => {
  expect(await captureGatewayHealth({ ...config, ...patch }, store, upstream)).toBe(false);
  expect(upstream).not.toHaveBeenCalled(); expect(store).not.toHaveBeenCalled();
});

test('denied, rate-limited, invalid and missing reads never become healthy', async () => {
  for (const [status, failure] of [[401, 'access_denied'], [403, 'access_denied'], [429, 'rate_limited'], [500, 'provider_error']] as const) {
    upstream.mockImplementation(async () => new Response('private detail', { status }));
    expect(await captureGatewayHealth(config, store, upstream, () => at)).toBe(true);
    expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ status: 'unavailable', failure });
  }
  for (const body of ['', '{', 'x'.repeat(16385)]) {
    upstream.mockImplementation(async () => new Response(body));
    await captureGatewayHealth(config, store, upstream, () => at);
    expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'invalid_response' });
  }
  upstream.mockRejectedValue(Error('private network details'));
  await captureGatewayHealth(config, store, upstream, () => at);
  expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'network' });
  await captureGatewayHealth({ ...config, token: undefined }, store, upstream, () => at);
  expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'configuration' });
  expect(JSON.stringify(store.mock.calls)).not.toContain('private');
});

test('shared deadline and uncertain writes cannot replay or record late success', async () => {
  jest.useFakeTimers();
  let release!: (value: Response) => void;
  upstream.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  upstream.mockImplementationOnce(async () => Response.json(empty));
  const pending = captureGatewayHealth(config, store, upstream, () => at);
  await jest.advanceTimersByTimeAsync(5000);
  expect(await pending).toBe(true);
  expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'timeout' });
  release(Response.json(empty)); await jest.advanceTimersByTimeAsync(0);
  expect(store).toHaveBeenCalledTimes(1);
  upstream.mockImplementation(async () => Response.json(empty));
  for (const result of [{ data: false }, { error: 'private' }]) {
    const write = jest.fn(async () => result);
    expect(await captureGatewayHealth(config, write, upstream)).toBe(false);
    expect(write).toHaveBeenCalledTimes(1);
  }
  expect(await captureGatewayHealth(config, () => { throw Error('private'); }, upstream)).toBe(false);
  expect(await captureGatewayHealth(config, () => Promise.reject(Error('private')), upstream)).toBe(false);
  const write = jest.fn(() => new Promise<{ data: boolean }>(() => { /* Simulates an unacknowledged write. */ }));
  const uncertain = captureGatewayHealth(config, write, upstream);
  await jest.advanceTimersByTimeAsync(1500);
  expect(await uncertain).toBe(false); expect(write).toHaveBeenCalledTimes(1);
});

function sample(lane: 'gateway' | 'reads', status: number | null, outcome: string, cache = 'miss') {
  const groups = lane === 'gateway' ? [{ key: '$workers.outcome', value: outcome }, { key: '$workers.event.response.status', value: status }]
    : [{ key: 'event', value: outcome }, { key: 'cache', value: cache }, { key: 'status', value: status }];
  return { success: true, errors: [], result: { calculations: ['count', 'total_ms', 'max_ms'].map((alias, index) => ({
    alias, aggregates: [{ groups, interval: 1, sampleInterval: 1, value: index ? 20 : 1 }],
  })) } };
}
test('aggregate projection separates errors, rejection, throttling, missing status and cache results', () => {
  for (const [status, field] of [[200, 'count'], [503, 'errors'], [403, 'rejected'], [429, 'throttled'], [null, 'unknown']] as const) {
    expect(projectGatewayLane(sample('gateway', status, 'ok'), 'gateway')).toMatchObject({ [field]: 1, average_ms: 20 });
  }
  expect(projectGatewayLane(sample('gateway', null, 'exception'), 'gateway').errors).toBe(1);
  expect(projectGatewayLane(sample('reads', 200, 'scale_read', 'hit'), 'reads').hits).toBe(1);
  expect(projectGatewayLane(sample('reads', null, 'scale_read_error'), 'reads')).toMatchObject({ errors: 1, misses: 1 });
  expect(() => projectGatewayLane(sample('reads', 200, 'unknown'), 'reads')).toThrow();
  for (const input of [null, [], {}, { ...empty, success: false }, { ...empty, errors: ['private'] },
    { ...empty, result: { calculations: [] } }]) expect(() => projectGatewayLane(input, 'gateway')).toThrow();
  for (const mutate of [
    (v: ReturnType<typeof sample>) => { v.result.calculations[1]!.alias = 'count'; },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates[0]!.sampleInterval = 2; },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates[0]!.groups.pop(); },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates.push(v.result.calculations[0]!.aggregates[0]!); },
    (v: ReturnType<typeof sample>) => { v.result.calculations[1]!.aggregates = []; },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates[0]!.value = 0.5; },
  ]) { const value = sample('gateway', 200, 'ok'); mutate(value); expect(() => projectGatewayLane(value, 'gateway')).toThrow(); }
});
