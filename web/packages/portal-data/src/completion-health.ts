import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';
import { completionRecords } from './completion-investigation';

function date(value: unknown): string {
  if (typeof value !== 'string' || value.length > 50 || !Number.isFinite(Date.parse(value)))
    throw Error('Invalid completion observation time');
  return new Date(value).toISOString();
}
const optionalDate = (value: unknown) => (value === null ? null : date(value));
function count(value: unknown, maximum = 100): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > maximum)
    throw Error('Invalid completion count');
  return value;
}
/** Unknown or malformed evidence is never a passing check. */
export function completionHealth(value: unknown) {
  try {
    if (!record(value)) throw Error('Missing completion health');
    if (value.status === 'disabled') return { status: 'disabled' as const };
    if (value.status === 'unsupported') return { status: 'unsupported' as const };
    if (value.status === 'empty')
      return { status: 'empty' as const, observed_at: date(value.observed_at) };
    if (
      value.status !== 'ready' ||
      !uuid(value.event_id) ||
      typeof value.limited !== 'boolean' ||
      !['economy_v2', 'not_covered'].includes(String(value.policy))
    )
      throw Error('Invalid completion source');
    const result = {
      status: 'ready' as const,
      event_id: value.event_id as string,
      records: completionRecords(value.records, count(value.checked)),
      observed_at: date(value.observed_at),
      scheduled_at: date(value.scheduled_at),
      policy: value.policy as 'economy_v2' | 'not_covered',
      limited: value.limited,
      checked: count(value.checked),
      invalid: count(value.invalid),
      matched: count(value.matched),
      missing: count(value.missing),
      mismatched: count(value.mismatched),
      duplicate: count(value.duplicate),
      unverified: count(value.unverified),
      sparks: count(value.sparks, 2000),
      failed_at: optionalDate(value.failed_at),
      recovered_at: optionalDate(value.recovered_at),
    };
    if (
      result.invalid > result.checked ||
      result.matched + result.missing + result.mismatched + result.duplicate + result.unverified !==
        result.checked ||
      (result.limited && result.checked !== 100) ||
      result.sparks > result.matched * 20 ||
      (result.recovered_at &&
        (!result.failed_at || Date.parse(result.recovered_at) < Date.parse(result.failed_at)))
    )
      throw Error('Inconsistent completion evidence');
    return result;
  } catch {
    return { status: 'unavailable' as const };
  }
}
export type CompletionHealth = ReturnType<typeof completionHealth>;
