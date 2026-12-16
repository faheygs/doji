import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { record, uuid } from '../../../../../website/admin-portal/workflow-contracts.mts';
import { employeeWorkflowRequest } from './employee-workflow';
import type { AssignmentKind } from './moderation-assignment-client';

export function assignmentHistory(value: unknown, before: number | null) {
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    value.items.length > 20 ||
    (value.next !== null && (!Number.isSafeInteger(value.next) || Number(value.next) < 1))
  )
    throw Error('Invalid assignment history.');
  let previous = before ?? Number.MAX_SAFE_INTEGER;
  const items = value.items.map((item) => {
    if (
      !record(item) ||
      !Number.isSafeInteger(item.revision) ||
      Number(item.revision) < 1 ||
      Number(item.revision) >= previous ||
      typeof item.occurred_at !== 'string' ||
      !Number.isFinite(Date.parse(item.occurred_at)) ||
      !uuid(item.actor_id) ||
      (item.prior_owner !== null && !uuid(item.prior_owner)) ||
      (item.next_owner !== null && !uuid(item.next_owner)) ||
      typeof item.actor_name !== 'string' ||
      !item.actor_name ||
      item.actor_name.length > 300 ||
      (item.next_owner !== null &&
        (typeof item.owner_name !== 'string' ||
          !item.owner_name ||
          item.owner_name.length > 300)) ||
      (item.reason !== null && (typeof item.reason !== 'string' || item.reason.length > 1000)) ||
      item.action !==
        (item.next_owner === null
          ? 'assignment_cleared'
          : item.prior_owner === null
            ? 'assigned'
            : 'reassigned')
    )
      throw Error('Invalid assignment entry.');
    previous = Number(item.revision);
    return {
      revision: previous,
      occurred_at: item.occurred_at,
      actor_name: item.actor_name,
      owner_name: item.owner_name as string | null,
      action: item.action as string,
      reason: item.reason as string | null,
    };
  });
  if (value.next !== null && (items.length !== 20 || value.next !== items.at(-1)?.revision))
    throw Error('Invalid history cursor.');
  return { items, next: value.next as number | null };
}

export function assignmentHistoryClient(controller: EmployeeSessionController) {
  const session = controller.getSnapshot().session;
  return async (kind: AssignmentKind, id: string, before: number | null, signal: AbortSignal) => {
    const current = () => {
      signal.throwIfAborted();
      const state = controller.getSnapshot();
      if (
        !session ||
        state.session !== session ||
        state.phase !== 'ready' ||
        !controller.isFresh() ||
        !state.operator?.capabilities[kind === 'suggestion' ? 'operations_read' : 'moderation_read']
      )
        throw Error('History access unavailable.');
    };
    current();
    if (!uuid(id) || (before !== null && (!Number.isSafeInteger(before) || before < 1)))
      throw Error('Invalid history request.');
    const result = await employeeWorkflowRequest(
      controller,
{
        name: 'admin_moderation_assignment_history_v2',
        args: { p_kind: kind, p_id: id, p_before: before },
      },
      current,
    );
    current();
    return assignmentHistory(result, before);
  };
}
