import { reportUuid } from '../../../../../contracts/reportConversation';
export type HistoryKind = 'report' | 'decision' | 'appeal';
export type HistoryCursor = { at: string; id: string };
export type HistoryPerson = { id: string; name: string } | null;
export type HistoryContext = {
  actor: HistoryPerson;
  statement: string | null;
  statement_source?: 'preserved_intake';
  reason: string | null;
  decision_id: string | null;
  reviewer: HistoryPerson;
  reviewed_at: string | null;
};
export type HistoryRow = HistoryCursor & {
  report_id: string;
  reference: string | null;
  state: string;
  policy: string;
  action: string | null;
  severity: string | null;
  context?: HistoryContext;
};
const text = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 100;
const person = (v: unknown): boolean =>
  v === null ||
  (!!v &&
    typeof v === 'object' &&
    reportUuid((v as HistoryPerson)!.id) &&
    typeof (v as HistoryPerson)!.name === 'string' &&
    (v as HistoryPerson)!.name.length > 0 &&
    (v as HistoryPerson)!.name.length <= 200);
function context(value: unknown, kind: HistoryKind, id: string) {
  const c = value as HistoryContext;
  const prose = (v: unknown) => v === null || (typeof v === 'string' && v.length <= 12000);
  return (
    !!c &&
    person(c.actor) &&
    person(c.reviewer) &&
    prose(c.statement) &&
    (c.statement_source === undefined || c.statement_source === 'preserved_intake') &&
    prose(c.reason) &&
    (kind === 'report' ? c.decision_id === null : reportUuid(c.decision_id)) &&
    (kind !== 'decision' || c.decision_id === id) &&
    (c.reviewed_at === null ||
      (typeof c.reviewed_at === 'string' && Number.isFinite(Date.parse(c.reviewed_at))))
  );
}
export function historyPage(
  value: unknown,
  reportId: string,
  subjectId: string | null,
  kind: HistoryKind,
  limit: number,
) {
  const v = value as {
    contract_version: unknown;
    report_id: unknown;
    subject_id: unknown;
    kind: unknown;
    items: unknown;
  };
  if (
    !v ||
    v.contract_version !== 2 ||
    v.report_id !== reportId ||
    !reportUuid(v.subject_id) ||
    (subjectId !== null && v.subject_id !== subjectId) ||
    v.kind !== kind ||
    !Array.isArray(v.items) ||
    v.items.length > limit + 1 ||
    !v.items.every((item: unknown) => {
      const r = item as HistoryRow;
      return (
        !!r &&
        reportUuid(r.id) &&
        reportUuid(r.report_id) &&
        typeof r.at === 'string' &&
        Number.isFinite(Date.parse(r.at)) &&
        text(r.state) &&
        text(r.policy) &&
        (r.reference === null ||
          (typeof r.reference === 'string' && /^(RPT|APL)-\d{4,19}$/.test(r.reference))) &&
        (r.action === null || text(r.action)) &&
        (r.severity === null || text(r.severity)) &&
        context(r.context, kind, r.id)
      );
    })
  )
    throw Error('User history could not be verified.');
  const rows = v.items as HistoryRow[];
  if (new Set(rows.map((row) => row.id)).size !== rows.length)
    throw Error('Duplicate history entry.');
  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}
