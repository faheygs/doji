import { readBodyText } from './json-body.ts';
import { gatewayHealthEndpoint } from './gateway-health-contract.ts';

export const requestKinds = ['reads', 'commands'] as const;
export type RequestKind = typeof requestKinds[number];
export const requestQueries = ['reads', 'read_failures', 'commands', 'command_failures'] as const;
export type RequestQuery = typeof requestQueries[number];
export const readOperations = ['feed', 'feed-locked', 'profile', 'engagement', 'poll', 'unknown'];
export const commandOperations = ['block_user', 'buy_in_today', 'clear_notification_history', 'complete_doji_with_post',
  'create_own_profile', 'delete_comment', 'dismiss_notification', 'edit_comment', 'equip_shop_item',
  'mark_notification_center_opened', 'mark_notification_attention_seen', 'mark_moderation_notice_read', 'moderate_report',
  'purchase_shop_item', 'register_native_push_endpoint', 'register_native_push_endpoint_v2', 'register_native_push_endpoint_v3',
  'remove_friendship', 'reserve_doji_media_upload', 'request_friendship', 'respond_to_friendship', 'review_challenge_suggestion',
  'set_comment_like', 'set_poll_vote_like', 'set_post_comments_disabled', 'set_post_reaction', 'submit_challenge_suggestion',
  'submit_comment', 'submit_content_report', 'submit_policy_report', 'submit_moderation_appeal', 'submit_poll_vote',
  'sync_notification_center_state', 'toggle_comment_like', 'toggle_poll_vote_like', 'toggle_post_reaction', 'unblock_user',
  'unregister_push_installation', 'update_own_profile'];
export const requestStages = ['route', 'authentication', 'cache_lookup', 'cache_body', 'origin_fetch', 'origin_body',
  'cache_write', 'backend_request', 'backend_response', 'unknown'];
const keys = (query: RequestQuery) => query === 'reads' ? ['route', 'event', 'status'] : query === 'read_failures'
  ? ['route', 'event', 'status', 'phase'] : query === 'commands' ? ['rpcName', 'outcome', 'status', 'wakeOutcome'] : ['rpcName', 'outcome'];
export function investigationQuery(kind: RequestQuery, now: number) {
  const read = kind.startsWith('read'), duration = read ? 'durationMs' : 'totalDurationMs';
  return { queryId: `doji-staging-investigation-${kind}`, timeframe: { from: now - 360000, to: now - 60000 },
    view: 'calculations', dry: true, chartType: 'aggregate', ignoreSeries: true, limit: 33,
    parameters: { filterCombination: 'and', filters: [
      { key: '$workers.scriptName', operation: 'eq', type: 'string', value: 'doji-orchestrator-staging' },
      ...(read ? [{ key: 'event', operation: 'eq', type: 'string', value: kind === 'reads' ? 'scale_read' : 'scale_read_error' }]
        : [{ key: 'metric', operation: 'eq', type: 'string', value: 'command_gateway' },
          { key: 'outcome', operation: 'in', type: 'string', value: kind === 'commands' ? 'committed,rejected' : 'upstream_transport_error' }]),
    ], groupBys: keys(kind).map(value => ({ value, type: value === 'status' ? 'number' : 'string' })),
    calculations: [{ operator: 'count', alias: 'count' },
      { operator: 'sum', key: duration, keyType: 'number', alias: 'total_ms' },
      { operator: 'max', key: duration, keyType: 'number', alias: 'max_ms' },
      ...(!read ? (kind === 'commands' ? ['upstreamDurationMs', 'wakeDurationMs'] : ['upstreamDurationMs']).map((key, i) =>
        ({ operator: 'max', key, keyType: 'number', alias: i ? 'wake_max_ms' : 'backend_max_ms' })) : []),
    ] } };
}
export async function isInvestigationRequest(request: Request, token: string, now = Date.now()) {
  if (request.url !== gatewayHealthEndpoint || request.method !== 'POST'
    || request.headers.get('authorization') !== `Bearer ${token}`) return false;
  try {
    const value = JSON.parse(await readBodyText(request.clone(), 4096)), at = value.timeframe?.to + 60000;
    return Number.isFinite(at) && Math.abs(at - now) < 60000
      && requestQueries.some(kind => JSON.stringify(value) === JSON.stringify(investigationQuery(kind, at)));
  } catch { return false; }
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid aggregate');
  return value as Record<string, unknown>;
}
export type InvestigationRow = { kind: RequestKind; operation: string; count: number; successes: number; errors: number;
  rejected: number; throttled: number; unknown: number; relay_delays: number; total_ms: number; max_ms: number;
  backend_max_ms: number | null; wake_max_ms: number | null; stages: { stage: string; count: number }[] };
/** Fixed operation names and numerical evidence only; never forward log messages or request identifiers. */
export function projectInvestigation(input: unknown, query: RequestQuery): InvestigationRow[] {
  const kind: RequestKind = query.startsWith('read') ? 'reads' : 'commands';
  const raw = object(input), result = object(raw.result), expected = investigationQuery(query, 0).parameters.calculations.map(c => c.alias);
  if (raw.success !== true || !Array.isArray(raw.errors) || raw.errors.length || !Array.isArray(result.calculations)
    || result.calculations.length !== expected.length) throw Error('Invalid response');
  const maps = new Map<string, Map<string, { value: number | null; groups: Record<string, unknown> }>>();
  for (const item of result.calculations) {
    const c = object(item), alias = String(c.alias);
    if (!expected.includes(alias) || maps.has(alias) || !Array.isArray(c.aggregates) || c.aggregates.length > 32) throw Error('Incomplete groups');
    const map = new Map<string, { value: number | null; groups: Record<string, unknown> }>();
    for (const entry of c.aggregates) {
      const row = object(entry);
      if (!Array.isArray(row.groups) || row.groups.length !== keys(query).length || row.sampleInterval !== 1 || row.interval !== 1
        || (row.value !== null && (typeof row.value !== 'number' || !Number.isFinite(row.value) || row.value < 0 || row.value > 1e12))) throw Error('Invalid metric');
      const groups = Object.fromEntries(row.groups.map(g => { const v = object(g); return [String(v.key), v.value]; }));
      if (Object.keys(groups).length !== keys(query).length || keys(query).some(k => !Object.hasOwn(groups, k))) throw Error('Invalid keys');
      const id = JSON.stringify(keys(query).map(k => groups[k]));
      if (map.has(id)) throw Error('Duplicate group');
      map.set(id, { value: row.value as number | null, groups });
    }
    maps.set(alias, map);
  }
  const counts = maps.get('count')!, output = new Map<string, InvestigationRow>();
  for (const map of maps.values()) if ([...map.keys()].some(id => !counts.has(id))) throw Error('Unmatched groups');
  for (const [id, entry] of counts) {
    const n = entry.value, total = maps.get('total_ms')?.get(id)?.value, max = maps.get('max_ms')?.get(id)?.value;
    if (!Number.isSafeInteger(n) || !n || n > 1e7 || total == null || max == null || max > 3600000
      || max > total + 1 || total > n * max + 1) throw Error('Invalid timings');
    const g = entry.groups, operation = g[kind === 'reads' ? 'route' : 'rpcName'] ?? 'unknown';
    if (typeof operation !== 'string' || !(kind === 'reads' ? readOperations : commandOperations).includes(operation)) throw Error('Unknown operation');
    const row = output.get(operation) ?? { kind, operation, count: 0, successes: 0, errors: 0, rejected: 0,
      throttled: 0, unknown: 0, relay_delays: 0, total_ms: 0, max_ms: 0, backend_max_ms: null, wake_max_ms: null, stages: [] };
    const status = query === 'command_failures' ? null : g.status, outcome = g[kind === 'reads' ? 'event' : 'outcome'];
    if (status !== null && (!Number.isInteger(status) || Number(status) < 100 || Number(status) > 599)) throw Error('Invalid status');
    if (!(kind === 'reads' ? ['scale_read', 'scale_read_error'] : ['committed', 'rejected', 'upstream_transport_error']).includes(String(outcome))) throw Error('Invalid outcome');
    if ((query === 'reads' && outcome !== 'scale_read') || (query === 'read_failures' && outcome !== 'scale_read_error')
      || (query === 'command_failures' && outcome !== 'upstream_transport_error')
      || (query === 'commands' && !['committed', 'rejected'].includes(String(outcome)))) throw Error('Query/outcome mismatch');
    const failed = (typeof status === 'number' && status >= 500) || outcome === 'upstream_transport_error'
      || (outcome === 'scale_read_error' && (status === null || Number(status) < 400));
    if (failed) row.errors += n;
    else if (status === 429) row.throttled += n;
    else if (typeof status === 'number' && status >= 400) row.rejected += n;
    else if (typeof status === 'number' && status >= 200 && status < 400 && ['scale_read', 'committed'].includes(String(outcome))) row.successes += n;
    else row.unknown += n;
    if (failed || status === 429) {
      const stage = kind === 'commands' ? (outcome === 'upstream_transport_error' ? 'backend_request' : 'backend_response') : g.phase ?? 'backend_response';
      if (typeof stage !== 'string' || !requestStages.includes(stage)) throw Error('Invalid stage');
      const prior = row.stages.find(s => s.stage === stage);
      if (prior) prior.count += n; else row.stages.push({ stage, count: n });
    }
    if (kind === 'commands') {
      if (query === 'commands' && !['not_required', 'accepted', 'recovery_only'].includes(String(g.wakeOutcome))) throw Error('Invalid wake');
      if (outcome === 'committed' && !['accepted', 'recovery_only'].includes(String(g.wakeOutcome))) throw Error('Missing committed wake');
      if (g.wakeOutcome === 'recovery_only') row.relay_delays += n;
      for (const metric of ['backend_max_ms', 'wake_max_ms'] as const) {
        const value = maps.get(metric)?.get(id)?.value;
        if (value != null) {
          if (value > max + 1) throw Error('Invalid phase duration');
          row[metric] = Math.max(row[metric] ?? 0, Math.round(value));
        }
      }
    }
    row.count += n; row.total_ms += total; row.max_ms = Math.max(row.max_ms, Math.round(max));
    output.set(operation, row);
  }
  return [...output.values()].map(row => ({ ...row, total_ms: Math.round(row.total_ms) }));
}
export function mergeInvestigation(rows: InvestigationRow[]) {
  const merged = new Map<string, InvestigationRow>();
  for (const row of rows) {
    const key = `${row.kind}:${row.operation}`, prior = merged.get(key);
    if (!prior) { merged.set(key, row); continue; }
    for (const metric of ['count', 'successes', 'errors', 'rejected', 'throttled', 'unknown', 'relay_delays', 'total_ms'] as const) prior[metric] += row[metric];
    prior.max_ms = Math.max(prior.max_ms, row.max_ms);
    for (const metric of ['backend_max_ms', 'wake_max_ms'] as const) if (row[metric] !== null) prior[metric] = Math.max(prior[metric] ?? 0, row[metric]);
    for (const stage of row.stages) {
      const existing = prior.stages.find(s => s.stage === stage.stage);
      if (existing) existing.count += stage.count; else prior.stages.push(stage);
    }
  }
  return [...merged.values()];
}
