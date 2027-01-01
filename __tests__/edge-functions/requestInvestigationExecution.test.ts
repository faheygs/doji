import { captureRequestInvestigation } from '../../supabase/functions/operational-health/request-investigation';
import { investigationQuery, isInvestigationRequest, projectInvestigation, mergeInvestigation, requestQueries, type RequestQuery } from '../../supabase/functions/_shared/request-investigation-contract';
import { gatewayHealthEndpoint } from '../../supabase/functions/_shared/gateway-health-contract';

const at = Date.parse('2027-01-01T02:00:00Z');
const config = { enabled: 'true', snapshotEnabled: 'true', environment: 'staging',
  supabaseUrl: 'https://ohrcupagdoilkwhecict.supabase.co', token: 'synthetic' };
const store = jest.fn(async (_args: { p_observation: Record<string, unknown> }) => ({ data: true }));
const upstream = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
beforeEach(() => { store.mockClear(); upstream.mockReset().mockRejectedValue(Error('Unmocked request denied')); });
afterEach(() => jest.useRealTimers());

function sample(kind: RequestQuery, status = 200, duration = 50, overrides: Record<string, unknown> = {}) {
  const groups: Record<string, unknown> = { ...(kind.startsWith('read')
    ? { route: 'feed', event: kind === 'read_failures' ? 'scale_read_error' : 'scale_read', status, phase: 'origin_fetch' }
    : { rpcName: 'update_own_profile', outcome: kind === 'command_failures' ? 'upstream_transport_error' : status === 200 ? 'committed' : 'rejected', status, wakeOutcome: status === 200 ? 'accepted' : 'not_required' }), ...overrides };
  return { success: true, errors: [], result: { calculations: investigationQuery(kind, at).parameters.calculations.map(c => ({ alias: c.alias,
    aggregates: [{ groups: investigationQuery(kind, at).parameters.groupBys.map(g => ({ key: g.value, value: groups[g.value] })),
      value: c.alias === 'count' ? 1 : c.alias.endsWith('max_ms') && c.alias !== 'max_ms' ? 10 : duration, sampleInterval: 1, interval: 1 }] })) } };
}
const successfulRead: typeof fetch = async (_url, init) => Response.json(sample(JSON.parse(String(init?.body)).queryId.replace('doji-staging-investigation-', '')));

test('only exact bounded Staging aggregates are admitted', async () => {
  const request = (body: string, url = gatewayHealthEndpoint) => new Request(url, { method: 'POST', headers: { authorization: 'Bearer synthetic' }, body });
  for (const kind of requestQueries) {
    const body = JSON.stringify(investigationQuery(kind, at));
    expect(await isInvestigationRequest(request(body), config.token, at)).toBe(true);
    expect(await isInvestigationRequest(request(body), 'wrong', at)).toBe(false);
    expect(await isInvestigationRequest(request(body), config.token, at + 60000)).toBe(false);
    expect(await isInvestigationRequest(request(body, gatewayHealthEndpoint + '?extra=true'), config.token, at)).toBe(false);
  }
  expect(await isInvestigationRequest(new Request(gatewayHealthEndpoint), config.token, at)).toBe(false);
  for (const body of ['{', '{}', 'x'.repeat(4097), JSON.stringify({ ...investigationQuery('reads', at), limit: 200 })])
    expect(await isInvestigationRequest(request(body), config.token, at)).toBe(false);
  upstream.mockImplementation(successfulRead);
  expect(await captureRequestInvestigation(config, store, upstream, () => at)).toBe(true);
  expect(upstream).toHaveBeenCalledTimes(4); expect(store).toHaveBeenCalledTimes(1);
  expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ status: 'ready', attempted_at: new Date(at).toISOString() });
});

test.each([{ enabled: 'false' }, { snapshotEnabled: 'false' }, { environment: 'production' }, { supabaseUrl: 'https://other.invalid' }])(
  'disabled or mixed bindings perform no I/O: %j', async patch => {
    expect(await captureRequestInvestigation({ ...config, ...patch }, store, upstream)).toBe(false);
    expect(upstream).not.toHaveBeenCalled(); expect(store).not.toHaveBeenCalled();
  });

test('unavailable sources retain safe classification and cannot imply recovery', async () => {
  for (const [status, failure] of [[401, 'access_denied'], [403, 'access_denied'], [429, 'rate_limited'], [500, 'provider_error']] as const) {
    upstream.mockImplementation(async () => new Response('private details', { status }));
    expect(await captureRequestInvestigation(config, store, upstream, () => at)).toBe(true);
    expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ status: 'unavailable', failure });
  }
  for (const body of ['', '{', 'x'.repeat(65537)]) {
    upstream.mockImplementation(async () => new Response(body));
    await captureRequestInvestigation(config, store, upstream, () => at);
    expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'invalid_response' });
  }
  upstream.mockRejectedValue(Error('private network details'));
  await captureRequestInvestigation(config, store, upstream, () => at);
  expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'network' });
  await captureRequestInvestigation({ ...config, token: undefined }, store, upstream, () => at);
  expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'configuration' });
  expect(JSON.stringify(store.mock.calls)).not.toContain('private');
});

test('deadlines, late reads and uncertain writes never retry or replace failure with success', async () => {
  jest.useFakeTimers();
  let release!: (value: Response) => void;
  upstream.mockImplementation(successfulRead).mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const pending = captureRequestInvestigation(config, store, upstream, () => at);
  await jest.advanceTimersByTimeAsync(5000);
  expect(await pending).toBe(true);
  expect(store.mock.lastCall?.[0].p_observation).toMatchObject({ failure: 'timeout' });
  release(Response.json(sample('reads'))); await jest.advanceTimersByTimeAsync(0);
  expect(store).toHaveBeenCalledTimes(1);
  for (const result of [{ data: false }, { error: 'private' }]) {
    const write = jest.fn(async () => result);
    expect(await captureRequestInvestigation(config, write, upstream)).toBe(false);
    expect(write).toHaveBeenCalledTimes(1);
  }
  expect(await captureRequestInvestigation(config, () => { throw Error('private'); }, upstream)).toBe(false);
  expect(await captureRequestInvestigation(config, () => Promise.reject(Error('private')), upstream)).toBe(false);
  const write = jest.fn(() => new Promise<{ data: boolean }>(() => { /* Unacknowledged storage. */ }));
  const uncertain = captureRequestInvestigation(config, write, upstream);
  await jest.advanceTimersByTimeAsync(1500);
  expect(await uncertain).toBe(false); expect(write).toHaveBeenCalledTimes(1);
});

test('projection and merging retain per-operation outcomes and phase evidence', () => {
  for (const kind of ['reads', 'commands'] as const) {
    for (const [status, field] of [[200, 'successes'], [403, 'rejected'], [429, 'throttled'], [503, 'errors'], [100, 'unknown']] as const)
      expect(projectInvestigation(sample(kind, status), kind)[0]).toMatchObject({ [field]: 1, count: 1 });
  }
  expect(projectInvestigation(sample('commands', 200, 50, { wakeOutcome: 'recovery_only' }), 'commands')[0]?.relay_delays).toBe(1);
  expect(projectInvestigation(sample('read_failures', 200), 'read_failures')[0]?.errors).toBe(1);
  const failed = projectInvestigation(sample('read_failures', 503), 'read_failures');
  const commands = projectInvestigation(sample('commands'), 'commands');
  expect(mergeInvestigation([...failed, ...structuredClone(failed), ...commands, ...structuredClone(commands)])).toMatchObject([
    { count: 2, errors: 2, stages: [{ stage: 'origin_fetch', count: 2 }] }, { count: 2, successes: 2, backend_max_ms: 10, wake_max_ms: 10 },
  ]);
  expect(projectInvestigation(sample('command_failures', 503), 'command_failures')[0]).toMatchObject({ errors: 1, stages: [{ stage: 'backend_request', count: 1 }] });
  const multi = sample('read_failures', 503);
  for (const c of multi.result.calculations) c.aggregates.push({ ...structuredClone(c.aggregates[0]!), groups: c.aggregates[0]!.groups.map(g => g.key === 'status' ? { ...g, value: 504 } : g) });
  expect(projectInvestigation(multi, 'read_failures')[0]).toMatchObject({ count: 2, stages: [{ stage: 'origin_fetch', count: 2 }] });
});

test('malformed, private and incomplete provider aggregates are rejected', () => {
  for (const input of [null, [], {}, { ...sample('reads'), success: false }, { ...sample('reads'), errors: ['private'] }])
    expect(() => projectInvestigation(input, 'reads')).toThrow();
  for (const mutate of [
    (v: ReturnType<typeof sample>) => { v.result.calculations[1]!.alias = 'count'; },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates[0]!.sampleInterval = 2; },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates[0]!.groups.pop(); },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates[0]!.groups[0]!.key = 'private'; },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates.push(v.result.calculations[0]!.aggregates[0]!); },
    (v: ReturnType<typeof sample>) => { v.result.calculations[1]!.aggregates = []; },
    (v: ReturnType<typeof sample>) => { v.result.calculations[0]!.aggregates[0]!.value = 0.5; },
    (v: ReturnType<typeof sample>) => { v.result.calculations[2]!.aggregates[0]!.value = 5000; },
  ]) { const value = sample('reads'); mutate(value); expect(() => projectInvestigation(value, 'reads')).toThrow(); }
  for (const overrides of [{ route: 'private member' }, { status: 700 }, { event: 'unknown' }, { event: 'scale_read_error' }])
    expect(() => projectInvestigation(sample('reads', 200, 50, overrides), 'reads')).toThrow();
  expect(() => projectInvestigation(sample('read_failures', 503, 50, { phase: 'private' }), 'read_failures')).toThrow();
  for (const wakeOutcome of ['private', 'not_required']) expect(() => projectInvestigation(sample('commands', 200, 50, { wakeOutcome }), 'commands')).toThrow();
  expect(() => projectInvestigation(sample('commands', 200, 5), 'commands')).toThrow();
});
