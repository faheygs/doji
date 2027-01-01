import { record } from '../../../../website/admin-portal/workflow-contracts.mts';
export const gatewayLabels = { gateway: 'Worker requests', reads: 'Cached reads', collector: 'Log collection' } as const;
const metrics = ['count', 'errors', 'rejected', 'throttled', 'unknown', 'hits', 'misses', 'average_ms', 'max_ms'] as const;
type Lane = 'gateway' | 'reads';
type Row = { lane: Lane } & Record<typeof metrics[number], number | null>;
function stamp(value: unknown) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw Error('Invalid observation time');
  return new Date(value).toISOString();
}
export function gatewayHealth(value: unknown) {
  try {
    if (!record(value)) throw Error('Unavailable');
    if (value.status === 'disabled') return { status: 'disabled' as const };
    const attempted_at = stamp(value.attempted_at);
    if (!Array.isArray(value.history) || value.history.length > 3) throw Error('Invalid history');
    const history = value.history.map((item: unknown) => {
      if (!record(item) || !Object.hasOwn(gatewayLabels, String(item.lane))) throw Error('Invalid lane');
      const failed_at = stamp(item.failed_at), last_failed_at = stamp(item.last_failed_at);
      const recovered_at = item.recovered_at === null ? null : stamp(item.recovered_at);
      if (failed_at > last_failed_at || (recovered_at && recovered_at <= last_failed_at)) throw Error('Invalid order');
      return { lane: item.lane as keyof typeof gatewayLabels, failed_at, last_failed_at, recovered_at };
    });
    if (new Set(history.map(row => row.lane)).size !== history.length) throw Error('Duplicate history');
    if (value.status === 'unavailable') return { status: 'unavailable' as const, attempted_at, history,
      failure: ['configuration', 'network', 'timeout', 'invalid_response', 'access_denied', 'rate_limited', 'provider_error'].includes(String(value.failure)) ? String(value.failure) : 'invalid_response' };
    if (value.status !== 'ready' || !Array.isArray(value.rows) || value.rows.length !== 2) throw Error('Invalid rows');
    const window_start = stamp(value.window_start), window_end = stamp(value.window_end);
    if (Date.parse(window_end) - Date.parse(window_start) !== 300000 || Date.parse(attempted_at) - Date.parse(window_end) !== 60000) throw Error('Invalid window');
    const rows = value.rows.map((item: unknown) => {
      if (!record(item) || !['gateway', 'reads'].includes(String(item.lane))) throw Error('Invalid lane');
      const row = { lane: item.lane as Lane } as Row;
      for (const key of metrics) {
        if (item.count === 0 && key.endsWith('_ms')) {
          if (item[key] !== null) throw Error('Empty timing');
          row[key] = null; continue;
        }
        if (!Number.isSafeInteger(item[key]) || Number(item[key]) < 0 || Number(item[key]) > (key.endsWith('_ms') ? 3600000 : 100000000)) throw Error('Invalid metric');
        row[key] = Number(item[key]);
      }
      if (row.errors! + row.rejected! + row.throttled! + row.unknown! > row.count! || row.hits! + row.misses! > row.count!
        || row.average_ms! > row.max_ms!) throw Error('Invalid totals');
      return row;
    });
    if (new Set(rows.map(row => row.lane)).size !== 2) throw Error('Duplicate rows');
    return { status: 'ready' as const, attempted_at, window_start, window_end, rows, history };
  } catch { return { status: 'unavailable' as const }; }
}
export type GatewayHealth = ReturnType<typeof gatewayHealth>;
export function gatewayCurrent(data: GatewayHealth | undefined, now = Date.now()) {
  const age = now - Date.parse(data?.attempted_at ?? '');
  return data?.status === 'ready' && age >= -30000 && age <= 180000;
}
