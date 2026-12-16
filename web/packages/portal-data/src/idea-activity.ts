import { record } from '../../../../website/admin-portal/workflow-contracts.mts';

export function ideaActivityTitle(action: string) {
  const labels: Record<string, string> = {
    'editorial.approved': 'Accepted into pool',
    'editorial.rejected': 'Rejected',
    'editorial.pending': 'Reopened for review',
    assignment_cleared: 'Assignment cleared',
  };
  return labels[action] ?? action.replace('editorial.', '').replaceAll('_', ' ');
}

/** An optional additive read: older servers must not imply a complete activity history. */
export function ideaActivity(value: unknown) {
  if (value === undefined) return undefined;
  const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
  if (!Array.isArray(value) || value.length > 30) throw Error('Invalid Doji activity.');
  const entries = value.map((entry) => {
    if (
      !record(entry) ||
      !text(entry.id, 100) ||
      !text(entry.action, 100) ||
      !text(entry.reason, 2000) ||
      !text(entry.actor_name, 160) ||
      !(entry.owner_name === null || text(entry.owner_name, 160)) ||
      !text(entry.occurred_at, 80) ||
      !Number.isFinite(Date.parse(entry.occurred_at))
    )
      throw Error('Invalid Doji activity.');
    return {
      id: entry.id,
      action: entry.action,
      reason: entry.reason,
      actor: entry.actor_name,
      owner: entry.owner_name,
      at: entry.occurred_at,
    };
  });
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length)
    throw Error('Duplicate Doji activity.');
  return entries;
}
