import { record } from '../../../../website/admin-portal/workflow-contracts.mts';
export const readNames: Record<string, string> = { feed: 'Feed', 'feed-locked': 'Feed previews', profile: 'Public profile', engagement: 'Post engagement', poll: 'Poll results', unknown: 'Unidentified read' };
const commands = 'block_user buy_in_today clear_notification_history complete_doji_with_post create_own_profile delete_comment dismiss_notification edit_comment equip_shop_item mark_notification_center_opened mark_notification_attention_seen mark_moderation_notice_read moderate_report purchase_shop_item register_native_push_endpoint register_native_push_endpoint_v2 register_native_push_endpoint_v3 remove_friendship reserve_doji_media_upload request_friendship respond_to_friendship review_challenge_suggestion set_comment_like set_poll_vote_like set_post_comments_disabled set_post_reaction submit_challenge_suggestion submit_comment submit_content_report submit_policy_report submit_moderation_appeal submit_poll_vote sync_notification_center_state toggle_comment_like toggle_poll_vote_like toggle_post_reaction unblock_user unregister_push_installation update_own_profile'.split(' ');
export const stageNames: Record<string, string> = { route: 'Request validation', authentication: 'Authentication', cache_lookup: 'Cache lookup', cache_body: 'Reading cached response', origin_fetch: 'Waiting for backend response', origin_body: 'Reading backend response', cache_write: 'Cache write', backend_request: 'Backend request', backend_response: 'Backend response', unknown: 'Unidentified stage' };
export const issueNames: Record<string, string> = { failure: 'Failed requests', slow: 'Slow requests', relay: 'Realtime wake delayed', collection: 'Log collection' };
export const operationName = (kind: string, name: string) => kind === 'collector' ? 'Log collection' : kind === 'reads' ? readNames[name] : name.replaceAll('_', ' ');
const metrics = ['count', 'successes', 'errors', 'rejected', 'throttled', 'unknown', 'relay_delays', 'total_ms', 'max_ms'] as const;
function stamp(value: unknown) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw Error('Invalid time');
  return new Date(value).toISOString();
}
function row(value: unknown) {
  if (!record(value) || !['reads', 'commands'].includes(String(value.kind)) || typeof value.operation !== 'string'
    || !(value.kind === 'reads' ? Object.hasOwn(readNames, value.operation) : commands.includes(value.operation))) throw Error('Invalid operation');
  const result = { kind: value.kind as 'reads' | 'commands', operation: value.operation } as { kind: 'reads' | 'commands'; operation: string } & Record<typeof metrics[number], number>;
  for (const key of metrics) {
    if (!Number.isSafeInteger(value[key]) || Number(value[key]) < 0 || Number(value[key]) > (key === 'total_ms' ? 1e12 : key === 'max_ms' ? 3600000 : 1e8)) throw Error('Invalid metric');
    result[key] = Number(value[key]);
  }
  if (!result.count || result.successes + result.errors + result.rejected + result.throttled + result.unknown !== result.count
    || result.relay_delays > result.successes || result.max_ms > result.total_ms + 1 || result.total_ms > result.count * result.max_ms + 1) throw Error('Invalid totals');
  const durations = { backend_max_ms: null, wake_max_ms: null } as Record<'backend_max_ms' | 'wake_max_ms', number | null>;
  for (const key of ['backend_max_ms', 'wake_max_ms'] as const) {
    if (value[key] !== null && (!Number.isSafeInteger(value[key]) || Number(value[key]) < 0 || Number(value[key]) > result.max_ms + 1 || result.kind !== 'commands')) throw Error('Invalid timing');
    durations[key] = value[key] as number | null;
  }
  if (!Array.isArray(value.stages) || value.stages.length > 10) throw Error('Invalid stages');
  const stages = value.stages.map((s: unknown) => {
    if (!record(s) || !Object.hasOwn(stageNames, String(s.stage)) || !Number.isSafeInteger(s.count) || Number(s.count) < 1) throw Error('Invalid stage');
    return { stage: String(s.stage), count: Number(s.count) };
  });
  if (new Set(stages.map(s => s.stage)).size !== stages.length || stages.reduce((sum, s) => sum + s.count, 0) !== result.errors + result.throttled) throw Error('Incomplete stages');
  return { ...result, ...durations, stages };
}
export type RequestInvestigationRow = ReturnType<typeof row>;
const failures = ['configuration', 'network', 'timeout', 'invalid_response', 'access_denied', 'rate_limited', 'provider_error'];
export function requestInvestigation(value: unknown) {
  try {
    if (!record(value)) throw Error('Unavailable');
    if (value.status === 'disabled') return { status: 'disabled' as const };
    const attempted_at = stamp(value.attempted_at);
    if (!Array.isArray(value.history) || value.history.length > 25 || typeof value.history_limited !== 'boolean') throw Error('Invalid history');
    const history = value.history.map((item: unknown) => {
      if (!record(item) || !Object.hasOwn(issueNames, String(item.issue))) throw Error('Invalid history');
      const collector = item.kind === 'collector', evidence = collector ? null : row(item.evidence);
      if (collector ? item.operation !== 'collector' || item.issue !== 'collection' : !evidence || item.kind !== evidence.kind || item.operation !== evidence.operation || item.issue === 'collection') throw Error('Invalid history identity');
      const failed_at = stamp(item.failed_at), last_failed_at = stamp(item.last_failed_at), recovered_at = item.recovered_at === null ? null : stamp(item.recovered_at);
      if (failed_at > last_failed_at || (recovered_at && recovered_at <= last_failed_at)) throw Error('Invalid order');
      const recovery = item.recovery === null ? null : row(item.recovery);
      if (recovery && (!recovered_at || recovery.kind !== item.kind || recovery.operation !== item.operation)) throw Error('Invalid recovery');
      return { kind: String(item.kind), operation: String(item.operation), issue: String(item.issue), failed_at, last_failed_at, recovered_at, evidence, recovery };
    });
    if (new Set(history.map(h => `${h.kind}:${h.operation}:${h.issue}`)).size !== history.length) throw Error('Duplicate history');
    if (value.status === 'unavailable') return { status: 'unavailable' as const, attempted_at, history, history_limited: value.history_limited,
      failure: failures.includes(String(value.failure)) ? String(value.failure) : 'invalid_response' };
    if (value.status !== 'ready' || !Array.isArray(value.rows) || value.rows.length > 48) throw Error('Invalid rows');
    const window_start = stamp(value.window_start), window_end = stamp(value.window_end), rows = value.rows.map(row);
    if (Date.parse(window_end) - Date.parse(window_start) !== 300000 || Date.parse(attempted_at) - Date.parse(window_end) !== 60000
      || new Set(rows.map(r => `${r.kind}:${r.operation}`)).size !== rows.length) throw Error('Invalid window');
    return { status: 'ready' as const, attempted_at, window_start, window_end, rows, history, history_limited: value.history_limited };
  } catch { return { status: 'unavailable' as const }; }
}
export type RequestInvestigation = ReturnType<typeof requestInvestigation>;
export function investigationCurrent(data: RequestInvestigation | undefined, now = Date.now()) {
  const age = now - Date.parse(data?.attempted_at ?? '');
  return data?.status === 'ready' && age >= -30000 && age <= 180000;
}
