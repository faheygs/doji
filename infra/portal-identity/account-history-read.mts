import { accountPhases, validSubmissionObservation, type SubmissionObservation } from '../../contracts/submissionReporting.ts';
import { record } from './portal-contracts.mts';

export type AccountHistoryRow = {
  journey: string; platform: 'ios' | 'android'; received_at: string; limited: boolean; events: SubmissionObservation[];
};
export type AccountHistoryRead = {
  status: 'ready' | 'disabled' | 'unavailable'; limited: boolean; rows: AccountHistoryRow[];
};
export function accountHistoryRead(value: unknown, checked: number): AccountHistoryRead {
  const empty: AccountHistoryRead = { status: 'unavailable', limited: false, rows: [] };
  if (!record(value)) return empty;
  if (value.enabled === false) return { ...empty, status: 'disabled' };
  if (value.enabled !== true || typeof value.limited !== 'boolean' || !Array.isArray(value.rows) || value.rows.length > 25) return empty;
  const rows: AccountHistoryRow[] = [], seen = new Set<string>();
  for (const row of value.rows) {
    if (!record(row) || typeof row.journey !== 'string' || !/^diag:[a-z0-9:-]{10,170}$/.test(row.journey) ||
      seen.has(row.journey) || !['ios', 'android'].includes(String(row.platform)) || typeof row.limited !== 'boolean' ||
      typeof row.received_at !== 'string' || row.received_at.length > 40 ||
      !(Date.parse(row.received_at) <= checked && Date.parse(row.received_at) >= checked - 30 * 86400000) ||
      !Array.isArray(row.events) || !row.events.length || row.events.length > 24) return empty;
    const events: SubmissionObservation[] = [];
    for (const event of row.events) {
      if (!record(event) || !validSubmissionObservation(event, Number(event.observedAt)) ||
        !accountPhases.some(phase => phase === event.phase) || event.journey !== row.journey ||
        event.observedAt > Date.parse(row.received_at) + 30000 ||
        (events.length && (event.phase !== events[0]!.phase || event.sequence <= events.at(-1)!.sequence ||
          event.observedAt < events.at(-1)!.observedAt))) return empty;
      events.push({ ...event });
    }
    seen.add(row.journey);
    rows.push({ journey: row.journey, platform: row.platform as 'ios' | 'android', received_at: row.received_at, limited: row.limited, events });
  }
  return { status: 'ready', limited: value.limited, rows };
}
