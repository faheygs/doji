import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';

export const completionReasons = {
  invalid_time: 'Completion time needs review',
  missing_receipt: 'Reward receipt missing',
  missing_ledger: 'Ledger entry missing',
  mismatch: 'Reward entries disagree',
  duplicate: 'Multiple ledger entries',
};
type Reason = keyof typeof completionReasons;
function reason(value: unknown): Reason {
  if (typeof value !== 'string' || !Object.hasOwn(completionReasons, value))
    throw Error('Invalid issue');
  return value as Reason;
}
function id(value: unknown): string {
  if (!uuid(value)) throw Error('Invalid record identity');
  return value as string;
}
function date(value: unknown): string {
  if (typeof value !== 'string' || value.length > 50 || !Number.isFinite(Date.parse(value)))
    throw Error('Invalid observation');
  return new Date(value).toISOString();
}
function integer(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || Math.abs(value) > 2147483647)
    throw Error('Invalid amount');
  return value;
}
export function completionRecord(value: unknown) {
  if (
    !record(value) ||
    !Array.isArray(value.issues) ||
    value.issues.length > 5 ||
    !Array.isArray(value.ledger) ||
    value.ledger.length > 2
  )
    throw Error('Invalid completion evidence');
  const participant_id = id(value.participant_id);
  if (value.ledger_reference !== `economy_v2:completion:${participant_id}`)
    throw Error('Mismatched reference');
  const outcome =
    value.outcome === 'matched' || value.outcome === 'unverified'
      ? value.outcome
      : reason(value.outcome);
  const issues = value.issues.map(reason);
  if (
    new Set(issues).size !== issues.length ||
    (outcome !== 'matched' && outcome !== 'unverified' && !issues.includes(outcome))
  )
    throw Error('Inconsistent issue');
  return {
    participant_id,
    account_id: id(value.account_id),
    outcome,
    issues,
    completed_at: value.completed_at === null ? null : date(value.completed_at),
    receipt_amount: value.receipt_amount === null ? null : integer(value.receipt_amount),
    ledger_reference: value.ledger_reference as string,
    ledger: value.ledger.map((entry: unknown) => {
      if (!record(entry) || !['challenge_complete', 'other'].includes(String(entry.reason)))
        throw Error('Invalid ledger');
      return { id: id(entry.id), amount: integer(entry.amount), reason: String(entry.reason) };
    }),
  };
}
export function completionRecords(value: unknown, expected?: number) {
  try {
    if (!Array.isArray(value) || value.length > 100) throw Error('Missing records');
    const rows = value.map(completionRecord);
    if (expected !== undefined && rows.length !== expected)
      throw Error('Incomplete record evidence');
    if (new Set(rows.map((row) => row.participant_id)).size !== rows.length)
      throw Error('Duplicate records');
    return { status: 'ready' as const, rows };
  } catch {
    return { status: 'unavailable' as const };
  }
}
export function completionInvestigation(value: unknown) {
  try {
    if (
      !record(value) ||
      value.status !== 'ready' ||
      typeof value.limited !== 'boolean' ||
      !Array.isArray(value.incidents) ||
      value.incidents.length > 25
    )
      throw Error('Missing history');
    const incidents = value.incidents.map((item: unknown) => {
      if (!record(item) || integer(item.id) <= 0) throw Error('Invalid incident');
      const first = completionRecord(item.first_evidence),
        last = completionRecord(item.last_evidence);
      const recovery =
        item.recovery_evidence === null ? null : completionRecord(item.recovery_evidence);
      const participant = id(item.participant_id),
        issue = reason(item.reason);
      const opened = date(item.opened_at),
        observed = date(item.last_observed_at);
      const recovered = item.recovered_at === null ? null : date(item.recovered_at);
      if (
        first.participant_id !== participant ||
        last.participant_id !== participant ||
        !first.issues.includes(issue) ||
        !last.issues.includes(issue) ||
        observed < opened ||
        (recovered === null) !== (recovery === null) ||
        (recovered && recovered < observed) ||
        (recovery &&
          (recovery.participant_id !== participant ||
            recovery.outcome !== 'matched' ||
            recovery.issues.length))
      )
        throw Error('Inconsistent history');
      return {
        id: item.id as number,
        event_id: id(item.event_id),
        participant_id: participant,
        reason: issue,
        opened_at: opened,
        last_observed_at: observed,
        recovered_at: recovered,
        first,
        last,
        recovery,
      };
    });
    if (new Set(incidents.map((item) => item.id)).size !== incidents.length)
      throw Error('Duplicate history');
    return {
      status: 'ready' as const,
      observed_at: date(value.observed_at),
      limited: value.limited,
      incidents,
    };
  } catch {
    return { status: 'unavailable' as const };
  }
}
export type CompletionRecord = ReturnType<typeof completionRecord>;
export type CompletionInvestigation = ReturnType<typeof completionInvestigation>;
