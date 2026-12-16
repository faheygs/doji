import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { ownership, record, uuid } from '../../../../../website/admin-portal/workflow-contracts.mts';
import { employeeWorkflowRequest } from './employee-workflow';

export type AssignmentKind = 'appeal' | 'suggestion';
export type ReviewerChoice = { id: string; label: string };
export type AssignmentIntent = Readonly<{
  p_kind: AssignmentKind;
  p_id: string;
  p_revision: number;
  p_source_version: string;
  p_target: string;
  p_request_id: string;
  p_reason: string;
}>;
const pending = new WeakMap<object, AssignmentIntent>();
const sending = new WeakSet<object>();
export const pendingAssignment = (controller: EmployeeSessionController) => {
  const session = controller.getSnapshot().session;
  return session ? pending.get(session) : undefined;
};
export function assignmentPage(value: unknown, kind: AssignmentKind, id: string) {
  const own = ownership(value, { kind, id });
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    value.items.length > 50 ||
    (value.next !== null && !uuid(value.next)) ||
    own.can_release
  )
    throw Error('Assignment could not be verified.');
  const items = value.items.map((item): ReviewerChoice => {
    if (
      !record(item) ||
      !uuid(item.id) ||
      typeof item.label !== 'string' ||
      !item.label ||
      item.label.length > 300
    )
      throw Error('Reviewer could not be verified.');
    return { id: item.id, label: item.label };
  });
  if (
    new Set(items.map((item) => item.id)).size !== items.length ||
    (value.next !== null && value.next !== items.at(-1)?.id)
  )
    throw Error('Assignment cursor could not be verified.');
  return { ...own, items, next: value.next as string | null };
}
export function moderationAssignmentClient(controller: EmployeeSessionController) {
  const session = controller.getSnapshot().session;
  function current(kind: AssignmentKind, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const state = controller.getSnapshot();
    if (
      !session ||
      state.session !== session ||
      state.phase !== 'ready' ||
      !controller.isFresh() ||
      !state.operator?.capabilities[kind === 'suggestion' ? 'operations_read' : 'moderation_read']
    )
      throw Error('Assignment access unavailable.');
  }
  return {
    async read(kind: AssignmentKind, id: string, after: string | null, signal: AbortSignal) {
      current(kind, signal);
      if (!uuid(id) || (after !== null && !uuid(after))) throw Error('Invalid record.');
      const result = await employeeWorkflowRequest(
        controller,
{
          name: 'admin_moderation_assignment_v2',
          args: { p_kind: kind, p_id: id, p_after: after },
        },
        () => current(kind, signal),
      );
      current(kind, signal);
      return assignmentPage(result, kind, id);
    },
    async submit(input: AssignmentIntent) {
      current(input.p_kind);
      if (sending.has(session!)) throw Error('An assignment is already being sent.');
      if (
        !uuid(input.p_id) ||
        !uuid(input.p_target) ||
        !uuid(input.p_request_id) ||
        !Number.isSafeInteger(input.p_revision) ||
        input.p_revision < 0 ||
        !input.p_source_version ||
        input.p_reason.length > 1000 ||
        input.p_reason !== input.p_reason.trim()
      )
        throw Error('Invalid assignment.');
      const previous = pending.get(session!);
      if (previous && JSON.stringify(previous) !== JSON.stringify(input))
        throw Error('Resolve the earlier assignment first.');
      const intent = previous ?? Object.freeze({ ...input });
      sending.add(session!);
      try {
        const result = await employeeWorkflowRequest(
          controller,
{ name: 'admin_assign_moderation_v2', args: { ...intent } },
          () => {
            current(input.p_kind);
            pending.set(session!, intent);
          },
        );
        current(input.p_kind);
        if (
          !record(result) ||
          result.kind !== intent.p_kind ||
          result.id !== intent.p_id ||
          result.assigned_to !== intent.p_target ||
          result.revision !== intent.p_revision + 1
        )
          throw Error('Assignment result unconfirmed.');
        pending.delete(session!);
      } catch (error) {
        if (record(error) && [400, 401, 403, 404, 409, 422].includes(Number(error.status)))
          pending.delete(session!);
        throw error;
      } finally {
        sending.delete(session!);
      }
    },
  };
}
