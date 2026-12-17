import { record } from '../../../../website/admin-portal/workflow-contracts.mts';
import { platformIncidents } from './platform-incidents';

const phases = ['scheduled', 'awaiting_activation', 'live', 'elapsed', 'closed'] as const;
const issues = [
  'invalid_schedule',
  'invalid_participation_window',
  'invalid_poll_options',
  'poll_card_unavailable',
] as const;
function choice<T extends string>(value: unknown, values: readonly T[]): T {
  if (typeof value !== 'string' || !values.includes(value as T))
    throw Error('Invalid progress category');
  return value as T;
}
function date(value: unknown): string {
  if (typeof value !== 'string' || value.length > 50 || !Number.isFinite(Date.parse(value)))
    throw Error('Invalid progress time');
  return new Date(value).toISOString();
}
const optionalDate = (value: unknown) => (value === null ? null : date(value));
function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > 100)
    throw Error('Invalid bounded count');
  return value;
}
function occurrence(value: unknown) {
  if (value === null) return null;
  if (
    !record(value) ||
    value.enabled !== true ||
    !Array.isArray(value.issues) ||
    value.issues.length > 4
  )
    throw Error('Invalid occurrence');
  return {
    state: choice(value.state, ['checked', 'needs_attention', 'limited'] as const),
    audience: choice(value.audience, ['selected_members', 'all_members'] as const),
    phase: choice(value.phase, phases),
    scheduled_at: date(value.scheduled_at),
    activated_at: optionalDate(value.activated_at),
    closes_at: optionalDate(value.closes_at),
    poll_options: choice(value.poll_options, [
      'not_required',
      'limited',
      'invalid',
      'verified',
    ] as const),
    poll_card: choice(value.poll_card, [
      'not_required',
      'not_checked_before_activation',
      'not_checked_after_window',
      'missing',
      'unavailable',
      'verified',
    ] as const),
    issues: value.issues.map((item) => choice(item, issues)),
  };
}
function queue(value: unknown, kind: 'held' | 'retained') {
  if (!record(value) || typeof value.limited !== 'boolean') throw Error('Invalid queue');
  const result = {
    count: count(value.count),
    limited: value.limited,
    oldest_at: optionalDate(value.oldest_at),
    protected: count(value[kind]),
    waiting: count(value.waiting),
    pending: count(value.pending),
  };
  if (
    result.protected + result.waiting + result.pending !== result.count ||
    (result.limited && result.count !== 100) ||
    (result.count === 0) !== (result.oldest_at === null)
  )
    throw Error('Inconsistent queue');
  return result;
}
function readiness(value: unknown) {
  try {
    if (!record(value)) throw Error('Missing readiness');
    if (value.status === 'disabled') return { status: 'disabled' as const };
    if (value.status !== 'ready') throw Error('Unavailable readiness');
    return {
      status: 'ready' as const,
      observed_at: date(value.observed_at),
      current: occurrence(value.current),
      next: occurrence(value.next),
    };
  } catch {
    return { status: 'unavailable' as const };
  }
}
function cleanup(value: unknown) {
  try {
    if (!record(value)) throw Error('Missing cleanup');
    if (value.status === 'disabled') return { status: 'disabled' as const };
    if (value.status !== 'ready' || !record(value.accounts)) throw Error('Unavailable cleanup');
    return {
      status: 'ready' as const,
      observed_at: date(value.observed_at),
      media: queue(value.media, 'held'),
      accounts: {
        ...queue(value.accounts, 'retained'),
        retry_at: optionalDate(value.accounts.retry_at),
      },
    };
  } catch {
    return { status: 'unavailable' as const };
  }
}
/** Source failures stay independent. Never retain content, object paths or provider errors. */
export function platformProgress(value: unknown) {
  const enabled = record(value) && value.status === 'ready';
  const fallback =
    record(value) && value.status === 'disabled' ? { status: 'disabled' } : undefined;
  return {
    readiness: readiness(enabled ? value.readiness : fallback),
    cleanup: cleanup(enabled ? value.cleanup : fallback),
    details: platformIncidents(enabled ? value.details : fallback),
  };
}
export type PlatformProgress = ReturnType<typeof platformProgress>;
export const progressFresh = (at: string, now = Date.now()) =>
  Date.parse(at) <= now + 30000 && now - Date.parse(at) <= 180000;
