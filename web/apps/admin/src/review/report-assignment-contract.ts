import { reportUuid } from '../../../../../contracts/reportConversation';
export type Assignment = Readonly<{
  target: string;
  expectedOwner: string | null;
  expectedUpdatedAt: string | null;
}>;
export type Reviewer = { id: string; label: string };
export function assignmentPage(value: unknown, id: string) {
  const v = value as {
    report_id: unknown;
    assigned_to: unknown;
    updated_at: unknown;
    can_assign: unknown;
    items: unknown;
  };
  if (
    !v ||
    v.report_id !== id ||
    !(v.assigned_to === null || reportUuid(v.assigned_to)) ||
    !(
      v.updated_at === null ||
      (typeof v.updated_at === 'string' && Number.isFinite(Date.parse(v.updated_at)))
    ) ||
    typeof v.can_assign !== 'boolean' ||
    !Array.isArray(v.items) ||
    v.items.length > 51 ||
    !v.items.every((item: unknown) => {
      const row = item as Reviewer;
      return (
        !!row &&
        reportUuid(row.id) &&
        typeof row.label === 'string' &&
        row.label.length > 0 &&
        row.label.length <= 300
      );
    })
  )
    throw Error('Assignment could not be verified.');
  const items = v.items.slice(0, 50) as Reviewer[];
  if (new Set(items.map((row) => row.id)).size !== items.length)
    throw Error('Assignment could not be verified.');
  return {
    owner: v.assigned_to as string | null,
    updatedAt: v.updated_at as string | null,
    canAssign: v.can_assign,
    items,
    hasMore: v.items.length > 50,
  };
}
