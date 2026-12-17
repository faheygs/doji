import { record } from '../../../../website/admin-portal/workflow-contracts.mts';

export const incidentSignals = [
  'current_doji',
  'next_doji',
  'readiness_read',
  'cleanup_read',
  'cleanup_run',
] as const;
export const incidentReasons = [
  'invalid_schedule',
  'invalid_participation_window',
  'invalid_poll_options',
  'poll_card_unavailable',
  'awaiting_activation',
  'awaiting_close',
  'readiness_unavailable',
  'cleanup_unavailable',
  'cleanup_failed',
] as const;
export const cleanupPhases = [
  'command',
  'operational_retention',
  'expired_media',
  'committed_intents',
  'push_endpoints',
  'rate_limits',
  'post_media',
  'account_media',
  'queue_check',
  'scheduler_logs',
  'complete',
] as const;
function choice<T extends string>(v: unknown, allowed: readonly T[]): T {
  if (typeof v !== 'string' || !allowed.includes(v as T)) throw Error('Invalid incident category');
  return v as T;
}
function date(v: unknown): string {
  if (typeof v !== 'string' || v.length > 50 || !Number.isFinite(Date.parse(v)))
    throw Error('Invalid incident time');
  return new Date(v).toISOString();
}
const optionalDate = (v: unknown) => (v === null ? null : date(v));
function incident(v: unknown) {
  if (!record(v) || !Number.isSafeInteger(v.id) || Number(v.id) < 1)
    throw Error('Invalid incident');
  const result = {
    id: Number(v.id),
    signal: choice(v.signal, incidentSignals),
    reason: choice(v.reason, incidentReasons),
    phase: v.phase === null ? null : choice(v.phase, cleanupPhases),
    opened_at: date(v.opened_at),
    last_observed_at: date(v.last_observed_at),
    ended_at: optionalDate(v.ended_at),
    ended_reason:
      v.ended_reason === null ? null : choice(v.ended_reason, ['recovered', 'superseded'] as const),
  };
  if (
    (result.ended_at === null) !== (result.ended_reason === null) ||
    result.last_observed_at < result.opened_at ||
    (result.ended_at && result.ended_at < result.last_observed_at)
  )
    throw Error('Invalid incident ordering');
  return result;
}
export function platformIncidents(v: unknown) {
  try {
    if (record(v) && v.status === 'disabled') return { status: 'disabled' as const };
    if (
      !record(v) ||
      v.status !== 'ready' ||
      !Array.isArray(v.latest) ||
      v.latest.length !== 5 ||
      !Array.isArray(v.incidents) ||
      v.incidents.length > 25 ||
      !Array.isArray(v.open_signals) ||
      v.open_signals.length > 5
    )
      throw Error('Unavailable incident history');
    const latest = v.latest.map((item) => {
      if (!record(item)) throw Error('Invalid latest check');
      return {
        signal: choice(item.signal, incidentSignals),
        observed_at: optionalDate(item.observed_at),
        state: choice(item.state, ['unknown', 'passed', 'failed', 'waiting'] as const),
        reason: item.reason === null ? null : choice(item.reason, incidentReasons),
      };
    });
    if (new Set(latest.map((item) => item.signal)).size !== 5) throw Error('Duplicate check');
    const incidents = v.incidents.map(incident),
      open_signals = v.open_signals.map((item) => choice(item, incidentSignals));
    if (
      new Set(incidents.map((item) => item.id)).size !== incidents.length ||
      new Set(open_signals).size !== open_signals.length
    )
      throw Error('Duplicate incident');
    const attempt = v.last_attempt;
    if (attempt !== null && !record(attempt)) throw Error('Invalid cleanup attempt');
    return {
      status: 'ready' as const,
      observed_at: date(v.observed_at),
      latest,
      incidents,
      open_signals,
      media_wait_until: optionalDate(v.media_wait_until),
      account_wait_until: optionalDate(v.account_wait_until),
      last_attempt:
        attempt === null
          ? null
          : {
              outcome: choice(attempt.outcome, ['succeeded', 'failed', 'deferred'] as const),
              phase: choice(attempt.phase, cleanupPhases),
              observed_at: date(attempt.observed_at),
            },
    };
  } catch {
    return { status: 'unavailable' as const };
  }
}
export type PlatformIncidents = ReturnType<typeof platformIncidents>;
