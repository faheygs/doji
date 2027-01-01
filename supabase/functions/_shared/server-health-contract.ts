export const serverHealthProject = 'ohrcupagdoilkwhecict';
export const serverHealthEndpoint = `https://api.supabase.com/v1/projects/${serverHealthProject}/analytics/endpoints/logs`;
export const serverHealthLanes = ['requests', 'sign_in', 'session_refresh', 'session_read', 'other_auth'] as const;
export const serverHealthOutcomes = ['success', 'rejected', 'throttled', 'failed', 'unknown'] as const;
// Aggregate at the provider. Never select bodies, identities, URLs, IPs or raw errors.
// A one-minute ingestion allowance is explicit; empty traffic is not recovery.
export const serverHealthSql = `select lane, outcome, count() as count, max(timestamp) as last_at from (
 select timestamp,
 multiIf(source = 'edge_logs', 'requests',
 log_attributes['path'] = '/token' and log_attributes['grant_type'] = 'password', 'sign_in',
 log_attributes['path'] = '/token' and log_attributes['grant_type'] = 'refresh_token', 'session_refresh',
 log_attributes['path'] = '/user', 'session_read', 'other_auth') as lane,
 multiIf(code >= 200 and code < 400, 'success', code = 429, 'throttled',
 code >= 400 and code < 500, 'rejected', code >= 500 and code < 600, 'failed', 'unknown') as outcome
 from (select timestamp, source, log_attributes,
 toInt32OrNull(if(source = 'edge_logs', log_attributes['response.status_code'], log_attributes['status'])) as code
 from logs where source in ('edge_logs', 'auth_logs')
 and (source != 'auth_logs' or lowerUTF8(log_attributes['msg']) = 'request completed')
 and (source != 'edge_logs' or (not startsWith(log_attributes['request.path'], '/auth/')
 and log_attributes['request.path'] not in (
 '/functions/v1/operational-health', '/rest/v1/rpc/get_operational_health',
 '/rest/v1/rpc/get_repairable_doji_alarms', '/rest/v1/rpc/refresh_daily_event_health_snapshots_v1',
 '/rest/v1/rpc/capture_employee_health_snapshot_v1', '/rest/v1/rpc/record_server_health_v1'))))
) group by lane, outcome order by lane, outcome limit 26`;

export function serverHealthUrl(now: number): URL {
  const url = new URL(serverHealthEndpoint);
  url.searchParams.set('sql', serverHealthSql);
  url.searchParams.set('iso_timestamp_start', new Date(now - 360000).toISOString());
  url.searchParams.set('iso_timestamp_end', new Date(now - 60000).toISOString());
  return url;
}

export function isServerHealthRequest(request: Request, token: string, now = Date.now()): boolean {
  const url = new URL(request.url), end = Date.parse(url.searchParams.get('iso_timestamp_end') || '');
  return request.method === 'GET' && !request.body && !url.username && !url.password && !url.hash
    && url.origin + url.pathname === serverHealthEndpoint
    && request.headers.get('authorization') === `Bearer ${token}`
    && url.searchParams.size === 3 && url.searchParams.get('sql') === serverHealthSql
    && Number.isFinite(end) && end <= now && end >= now - 120000
    && Date.parse(url.searchParams.get('iso_timestamp_start') || '') === end - 300000;
}

export function projectServerHealth(value: unknown, now: number) {
  if (!value || typeof value !== 'object' || !('result' in value) || ('error' in value && value.error)
    || !Array.isArray(value.result) || value.result.length > 25) throw Error('Invalid log response');
  const seen = new Set<string>();
  const rows = value.result.map((row: Record<string, unknown>) => {
    if (!row || !serverHealthLanes.includes(row.lane as typeof serverHealthLanes[number])
      || !serverHealthOutcomes.includes(row.outcome as typeof serverHealthOutcomes[number])
      || !Number.isSafeInteger(row.count) || Number(row.count) < 1 || Number(row.count) > 10000000
      || typeof row.last_at !== 'string') throw Error('Invalid log aggregate');
    const stamp = /(?:Z|[+-]\d{2}:\d{2})$/.test(row.last_at) ? row.last_at : row.last_at + 'Z';
    const last = Date.parse(stamp), key = `${row.lane}/${row.outcome}`;
    if (!Number.isFinite(last) || last < now - 360000 || last > now - 60000 || seen.has(key))
      throw Error('Invalid log observation');
    seen.add(key);
    return { lane: String(row.lane), outcome: String(row.outcome), count: Number(row.count), last_at: new Date(last).toISOString() };
  });
  return { status: 'ready', attempted_at: new Date(now).toISOString(),
    window_start: new Date(now - 360000).toISOString(), window_end: new Date(now - 60000).toISOString(), rows };
}
