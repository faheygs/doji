import {
  validSubmissionObservation,
  type SubmissionObservation,
} from '../../contracts/submissionReporting.ts';
import { record } from './portal-contracts.mts';

export type SubmissionHistoryRow = {
  journey: string;
  platform: 'ios' | 'android';
  phase: SubmissionObservation['phase'];
  first_failed_at: string;
  last_failed_at: string;
  recovered_at: string | null;
  received_at: string;
  limited: boolean;
  events: SubmissionObservation[];
};
export type SubmissionHistoryRead = {
  status: 'ready' | 'disabled' | 'unavailable';
  limited: boolean;
  rows: SubmissionHistoryRow[];
};
const submissionHistoryTime = (v: unknown) => (typeof v === 'string' && v.length <= 40 ? Date.parse(v) : NaN);
/** Allowlisted diagnostic evidence only. Never project actor hashes, content or raw errors. */
export function submissionHistoryRead(value: unknown, checked: number): SubmissionHistoryRead {
  const empty: SubmissionHistoryRead = { status: 'unavailable', limited: false, rows: [] };
  if (!record(value)) return empty;
  if (value.enabled === false) return { ...empty, status: 'disabled' };
  if (
    value.enabled !== true ||
    typeof value.limited !== 'boolean' ||
    !Array.isArray(value.rows) ||
    value.rows.length > 25
  )
    return empty;
  const rows: SubmissionHistoryRow[] = [],
    seen = new Set<string>();
  for (const item of value.rows) {
    if (!record(item)) return empty;
    const first = submissionHistoryTime(item.first_failed_at),
      last = submissionHistoryTime(item.last_failed_at),
      received = submissionHistoryTime(item.received_at);
    const recovered = item.recovered_at === null ? null : submissionHistoryTime(item.recovered_at);
    if (
      typeof item.journey !== 'string' ||
      !/^diag:[a-z0-9:-]{10,170}$/.test(item.journey) ||
      seen.has(item.journey) ||
      !['ios', 'android'].includes(item.platform as string) ||
      !['upload', 'submit', 'receipt', 'feed'].includes(item.phase as string) ||
      typeof item.limited !== 'boolean' ||
      !Array.isArray(item.events) ||
      !item.events.length ||
      item.events.length > 24 ||
      !(
        received <= checked &&
        received >= checked - 30 * 86400000 &&
        first <= last &&
        last <= received + 30000
      ) ||
      (recovered !== null && !(recovered >= last && recovered <= received + 30000))
    )
      return empty;
    const events: SubmissionObservation[] = [];
    for (const event of item.events) {
      // Retained histories can span batches; validate each event at its own observation time.
      if (
        !record(event) ||
        !validSubmissionObservation(event, Number(event.observedAt)) ||
        !['upload', 'submit', 'receipt', 'feed'].includes(event.phase) ||
        event.journey !== item.journey ||
        event.observedAt > received + 30000 ||
        (events.length &&
          (event.sequence <= events.at(-1)!.sequence ||
            event.observedAt < events.at(-1)!.observedAt))
      )
        return empty;
      events.push({ ...event });
    }
    seen.add(item.journey);
    rows.push({
      journey: item.journey,
      platform: item.platform as SubmissionHistoryRow['platform'],
      phase: item.phase as SubmissionHistoryRow['phase'],
      first_failed_at: item.first_failed_at as string,
      last_failed_at: item.last_failed_at as string,
      recovered_at: item.recovered_at as string | null,
      received_at: item.received_at as string,
      limited: item.limited,
      events,
    });
  }
  return { status: 'ready', limited: value.limited, rows };
}
