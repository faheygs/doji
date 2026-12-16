import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { record, uuid } from '../../../../../website/admin-portal/workflow-contracts.mts';
import { employeeWorkflowRequest } from './employee-workflow';

export function removalAssignmentPage(value: unknown, id: string) {
  if (
    !record(value) ||
    value.id !== id ||
    !Number.isSafeInteger(value.revision) ||
    Number(value.revision) < 1 ||
    !(value.owner === null || uuid(value.owner)) ||
    typeof value.can_assign !== 'boolean' ||
    !(value.next === null || uuid(value.next)) ||
    !Array.isArray(value.items) ||
    value.items.length > 50
  )
    throw Error('Reviewer choices could not be verified.');
  const items = value.items.map((row: unknown) => {
    if (
      !record(row) ||
      !uuid(row.id) ||
      typeof row.label !== 'string' ||
      !row.label ||
      row.label.length > 300
    )
      throw Error('Reviewer choices could not be verified.');
    return { id: row.id, label: row.label };
  });
  if (
    new Set(items.map((row) => row.id)).size !== items.length ||
    (value.next !== null && value.next !== items.at(-1)?.id)
  )
    throw Error('Reviewer choices could not be verified.');
  return {
    revision: Number(value.revision),
    owner: value.owner as string | null,
    canAssign: value.can_assign,
    items,
    next: value.next as string | null,
  };
}
export async function readRemovalAssignment(
  controller: EmployeeSessionController,
  id: string,
  after: string | null,
  signal: AbortSignal,
) {
  const state = controller.getSnapshot();
  const current = () => {
    signal.throwIfAborted();
    if (
      !uuid(id) ||
      !state.session ||
      state.phase !== 'ready' ||
      !state.operator?.capabilities.moderation_read ||
      !controller.isFresh() ||
      controller.getSnapshot().session !== state.session
    )
      throw Error('Reviewer access unavailable.');
  };
  current();
  const value = await employeeWorkflowRequest(
    controller,
{ name: 'admin_safety_assignment_v1', args: { p_id: id, p_after: after } },
    current,
  );
  current();
  return removalAssignmentPage(value, id);
}
