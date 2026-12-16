import type { HistoryCursor, HistoryKind, HistoryRow } from './report-history-contract';

export const historyKinds = ['report', 'decision', 'appeal'] as const;
export type HistoryCursors = Record<HistoryKind, HistoryCursor | null | false>;
export const firstHistoryPage: HistoryCursors = { report: null, decision: null, appeal: null };
export type CaseEvent = HistoryRow & { kind: HistoryKind };
export type RelatedCase = { id: string; reference: string | null; events: CaseEvent[] };
export function relatedCases(events: CaseEvent[], currentReport: string): RelatedCase[] {
  const grouped = new Map<string, Map<string, CaseEvent>>();
  for (const event of events) {
    if (event.report_id === currentReport) continue;
    const entries = grouped.get(event.report_id) ?? new Map<string, CaseEvent>();
    const key = `${event.kind}:${event.id}`;
    if (!entries.has(key)) entries.set(key, event);
    grouped.set(event.report_id, entries);
  }
  return [...grouped]
    .map(([id, entries]) => {
      const rows = [...entries.values()].sort(
        (a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id.localeCompare(a.id),
      );
      return {
        id,
        reference: rows.find((r) => r.reference?.startsWith('RPT-'))?.reference ?? null,
        events: rows,
      };
    })
    .sort(
      (a, b) =>
        Date.parse(b.events[0]!.at) - Date.parse(a.events[0]!.at) || b.id.localeCompare(a.id),
    );
}
