import { record } from '../../../../website/admin-portal/workflow-contracts.mts';

export const serverLanes = {
  requests: 'API requests', sign_in: 'Password sign-ins', session_refresh: 'Session renewals',
  session_read: 'Session checks', other_auth: 'Other authentication',
} as const;
export type ServerLane = keyof typeof serverLanes;
const outcomes = ['success', 'rejected', 'throttled', 'failed', 'unknown'] as const;
type Outcome = typeof outcomes[number];
function timestamp(value: unknown) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw Error('Invalid server observation time');
  return new Date(value).toISOString();
}
function lane(value: unknown): ServerLane {
  if (typeof value !== 'string' || !Object.hasOwn(serverLanes, value)) throw Error('Invalid server lane');
  return value as ServerLane;
}
export function serverHealth(value: unknown) {
  try {
    if (!record(value)) throw Error('Missing server observation');
    if (value.status === 'disabled') return { status: 'disabled' as const };
    if (!Array.isArray(value.history) || value.history.length > 5) throw Error('Invalid history');
    const history = value.history.map((item: unknown) => {
      if (!record(item)) throw Error('Invalid history row');
      const first = timestamp(item.failed_at), last = timestamp(item.last_failed_at);
      const recovered = item.recovered_at === null ? null : timestamp(item.recovered_at);
      const success = item.last_success_at === null ? null : timestamp(item.last_success_at);
      if (first > last || (recovered && recovered <= last)) throw Error('Invalid recovery order');
      return { lane: lane(item.lane), failed_at: first, last_failed_at: last, recovered_at: recovered, last_success_at: success };
    });
    if (new Set(history.map(row => row.lane)).size !== history.length) throw Error('Duplicate history');
    const attempted_at = timestamp(value.attempted_at);
    if (value.status === 'unavailable') {
      const failure = ['configuration', 'network', 'timeout', 'invalid_response', 'access_denied', 'rate_limited', 'provider_error'].includes(String(value.failure))
        ? String(value.failure) : 'invalid_response';
      return { status: 'unavailable' as const, attempted_at, failure, history };
    }
    if (value.status !== 'ready' || !Array.isArray(value.rows) || value.rows.length > 25) throw Error('Invalid aggregates');
    const window_start = timestamp(value.window_start), window_end = timestamp(value.window_end);
    if (Date.parse(window_end) - Date.parse(window_start) !== 300000 || Date.parse(attempted_at) - Date.parse(window_end) !== 60000) throw Error('Invalid window');
    const rows = value.rows.map((item: unknown) => {
      if (!record(item) || !Number.isSafeInteger(item.count) || Number(item.count) < 1 || Number(item.count) > 10000000
        || !outcomes.includes(item.outcome as Outcome)) throw Error('Invalid aggregate');
      const last_at = timestamp(item.last_at);
      if (last_at < window_start || last_at > window_end) throw Error('Out of window');
      return { lane: lane(item.lane), outcome: item.outcome as Outcome, count: Number(item.count), last_at };
    });
    if (new Set(rows.map(row => row.lane + '/' + row.outcome)).size !== rows.length) throw Error('Duplicate aggregate');
    return { status: 'ready' as const, attempted_at, window_start, window_end, rows, history };
  } catch { return { status: 'unavailable' as const }; }
}
export type ServerHealth = ReturnType<typeof serverHealth>;
export function serverHealthCurrent(data: ServerHealth | undefined, now = Date.now()) {
  const at = Date.parse(data?.attempted_at ?? '');
  return data?.status === 'ready' && at <= now + 30000 && now - at <= 180000;
}
