import { readBodyText } from './json-body.ts';
export const gatewayHealthEndpoint = 'https://api.cloudflare.com/client/v4/accounts/04eab92db3126696f42644ede0943a09/workers/observability/telemetry/query';
export const gatewayLanes = ['gateway', 'reads'] as const;
export type GatewayLane = typeof gatewayLanes[number];
export function gatewayHealthQuery(lane: GatewayLane, now: number) {
  const gateway = lane === 'gateway';
  const duration = gateway ? '$workers.wallTimeMs' : 'durationMs';
  return { queryId: `doji-staging-health-${lane}`, timeframe: { from: now - 360000, to: now - 60000 },
    view: 'calculations', dry: true, chartType: 'aggregate', ignoreSeries: true, limit: 33,
    parameters: { filterCombination: 'and', filters: [
      { key: '$workers.scriptName', operation: 'eq', type: 'string', value: 'doji-orchestrator-staging' },
      ...(gateway ? [
        { key: '$workers.eventType', operation: 'eq', type: 'string', value: 'fetch' },
        { key: '$workers.executionModel', operation: 'eq', type: 'string', value: 'stateless' },
        { key: '$workers.wallTimeMs', operation: 'exists', type: 'number' },
      ] : [{ key: 'event', operation: 'in', type: 'string', value: 'scale_read,scale_read_error' }]),
    ], groupBys: gateway
      ? [{ value: '$workers.outcome', type: 'string' }, { value: '$workers.event.response.status', type: 'number' }]
      : [{ value: 'event', type: 'string' }, { value: 'cache', type: 'string' }, { value: 'status', type: 'number' }],
    calculations: [{ operator: 'count', alias: 'count' },
      { operator: 'sum', key: duration, keyType: 'number', alias: 'total_ms' },
      { operator: 'max', key: duration, keyType: 'number', alias: 'max_ms' }],
    } };
}
export async function isGatewayHealthRequest(request: Request, token: string, now = Date.now()) {
  if (request.url !== gatewayHealthEndpoint || request.method !== 'POST'
    || request.headers.get('authorization') !== `Bearer ${token}`) return false;
  try {
    const raw = await readBodyText(request.clone(), 4096);
    const value = JSON.parse(raw), at = value.timeframe?.to + 60000;
    return Number.isFinite(at) && Math.abs(now - at) < 60000
      && gatewayLanes.some(lane => JSON.stringify(value) === JSON.stringify(gatewayHealthQuery(lane, at)));
  } catch { return false; }
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid aggregate');
  return value as Record<string, unknown>;
}
/** Only numeric aggregates and fixed enums survive the provider boundary. */
export function projectGatewayLane(input: unknown, lane: GatewayLane) {
  const raw = object(input), result = object(raw.result);
  if (raw.success !== true || !Array.isArray(raw.errors) || raw.errors.length
    || !Array.isArray(result.calculations) || result.calculations.length !== 3) throw Error('Invalid response');
  const maps = new Map<string, Map<string, { value: number; groups: Record<string, unknown> }>>();
  for (const item of result.calculations) {
    const calculation = object(item), alias = String(calculation.alias);
    if (!['count', 'total_ms', 'max_ms'].includes(alias) || maps.has(alias)
      || !Array.isArray(calculation.aggregates) || calculation.aggregates.length > 32) throw Error('Incomplete aggregates');
    const rows = new Map<string, { value: number; groups: Record<string, unknown> }>();
    for (const entry of calculation.aggregates) {
      const row = object(entry);
      if (!Array.isArray(row.groups) || row.groups.length !== (lane === 'gateway' ? 2 : 3)
        || typeof row.value !== 'number' || !Number.isFinite(row.value) || row.value < 0 || row.value > 1e12
        || row.sampleInterval !== 1 || row.interval !== 1) throw Error('Unsupported aggregate');
      const groups = Object.fromEntries(row.groups.map(value => { const group = object(value); return [String(group.key), group.value]; }));
      const keys = lane === 'gateway' ? ['$workers.outcome', '$workers.event.response.status'] : ['event', 'cache', 'status'];
      if (Object.keys(groups).length !== keys.length || keys.some(key => !Object.hasOwn(groups, key))) throw Error('Invalid grouping');
      const key = JSON.stringify(keys.map(name => groups[name]));
      if (rows.has(key)) throw Error('Duplicate group');
      rows.set(key, { value: row.value, groups });
    }
    maps.set(alias, rows);
  }
  let count = 0, errors = 0, rejected = 0, throttled = 0, unknown = 0, hits = 0, misses = 0, total = 0, maximum = 0;
  const counts = maps.get('count')!, sums = maps.get('total_ms')!, maxima = maps.get('max_ms')!;
  if (sums.size !== counts.size || maxima.size !== counts.size) throw Error('Incomplete timings');
  for (const [key, row] of counts) {
    const sum = sums.get(key)?.value, max = maxima.get(key)?.value, n = row.value;
    if (!Number.isSafeInteger(n) || n < 1 || n > 10000000 || sum === undefined || max === undefined || max > 3600000 || sum > n * max + 1) throw Error('Invalid timing');
    const status = row.groups[lane === 'gateway' ? '$workers.event.response.status' : 'status'];
    const outcome = row.groups[lane === 'gateway' ? '$workers.outcome' : 'event'];
    const failed = lane === 'gateway' ? outcome !== 'ok' : outcome === 'scale_read_error';
    if (lane === 'reads' && !['scale_read', 'scale_read_error'].includes(String(outcome))) throw Error('Invalid event');
    count += n; total += sum; maximum = Math.max(maximum, max);
    if (failed || (typeof status === 'number' && status >= 500 && status <= 599)) errors += n;
    else if (status === 429) throttled += n;
    else if (typeof status === 'number' && status >= 400 && status <= 499) rejected += n;
    else if (typeof status !== 'number' || status < 200 || status > 399) unknown += n;
    if (row.groups.cache === 'hit') hits += n;
    if (row.groups.cache === 'miss') misses += n;
  }
  return { lane, count, errors, rejected, throttled, unknown, hits, misses,
    average_ms: count ? Math.round(total / count) : null, max_ms: count ? Math.round(maximum) : null };
}
