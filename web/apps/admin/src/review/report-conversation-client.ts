import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { validModerationInput, type ModerationInput } from '@doji/portal-data/moderation-command';
import {
  reportConversationPage,
  reportConversationReceipt,
  reportUuid,
} from '../../../../../contracts/reportConversation';
import { employeeWorkflowRequest } from './employee-workflow';
import { assignmentPage, type Assignment } from './report-assignment-contract';
import { historyPage, type HistoryKind, type HistoryCursor } from './report-history-contract';

type Intent = Readonly<{
  kind: 'information' | 'escalation' | 'assignment' | 'decision';
  reportId: string;
  question: string;
  followUp: string | null;
  key: string;
  assignment?: Assignment;
  decision?: ModerationInput;
  session: NonNullable<ReturnType<EmployeeSessionController['getSnapshot']>['session']>;
}>;
const intents = new WeakMap<EmployeeSessionController, Intent>();
const running = new WeakSet<EmployeeSessionController>();
export function pendingReportRequest(controller: EmployeeSessionController) {
  const intent = intents.get(controller);
  if (intent && intent.session !== controller.getSnapshot().session) intents.delete(controller);
  return intents.get(controller);
}
export function reportConversationClient(controller: EmployeeSessionController) {
  function authorize(write = false) {
    const state = controller.getSnapshot();
    if (
      state.phase !== 'ready' ||
      !state.session ||
      !controller.isFresh() ||
      !state.operator?.capabilities.moderation_read ||
      (write && !state.operator.capabilities.moderation_write)
    )
      throw Error('Employee moderation access required.');
    const session = state.session;
    return () => {
      if (controller.getSnapshot().session !== session || !controller.isFresh())
        throw Error('Employee session changed.');
    };
  }
  return {
    async history(
      id: string,
      subjectId: string | null,
      kind: HistoryKind,
      limit: number,
      before: HistoryCursor | null,
      signal: AbortSignal,
    ) {
      const current = authorize();
      signal.throwIfAborted();
      const result = await employeeWorkflowRequest(
        controller,
{
          name: 'admin_report_user_history_v2',
          args: {
            p_report_id: id,
            p_kind: kind,
            p_limit: limit,
            p_before_at: before?.at ?? null,
            p_before_id: before?.id ?? null,
          },
        },
        () => {
          current();
          signal.throwIfAborted();
        },
      );
      current();
      signal.throwIfAborted();
      return historyPage(result, id, subjectId, kind, limit);
    },
    async decide(input: Omit<ModerationInput, 'key'>) {
      const current = authorize(true);
      if (running.has(controller)) throw Error('A request is still finishing.');
      const prior = pendingReportRequest(controller);
      const decision = Object.freeze({ ...input, key: prior?.key ?? crypto.randomUUID() });
      if (
        !validModerationInput(decision) ||
        !['decision', 'triage', 'review'].includes(decision.kind) ||
        (decision.kind === 'triage' && decision.action !== 'set_priority')
      )
        throw Error('Invalid report action.');
      if (
        prior &&
        (prior.kind !== 'decision' || JSON.stringify(prior.decision) !== JSON.stringify(decision))
      )
        throw Error('Retry the unconfirmed request before preparing another.');
      const intent: Intent =
        prior ??
        Object.freeze({
          kind: 'decision',
          reportId: decision.id,
          question: decision.reason ?? '',
          followUp: null,
          key: decision.key,
          decision,
          session: controller.getSnapshot().session!,
        });
      intents.set(controller, intent);
      running.add(controller);
      try {
        const result = await controller.moderate(intent.decision!, new AbortController().signal);
        current();
        intents.delete(controller);
        return result;
      } catch (error) {
        const status = error && typeof error === 'object' && 'status' in error ? error.status : 0;
        if (
          [400, 401, 403, 404, 409, 422].includes(Number(status)) &&
          intents.get(controller) === intent
        )
          intents.delete(controller);
        throw error;
      } finally {
        running.delete(controller);
      }
    },
    async assignment(id: string, signal: AbortSignal, after: string | null = null) {
      const current = authorize();
      signal.throwIfAborted();
      const value = await employeeWorkflowRequest(
        controller,
{
          name: 'admin_report_assignment_v1',
          args: { p_report_id: id, p_after: after },
        },
        () => {
          current();
          signal.throwIfAborted();
        },
      );
      current();
      signal.throwIfAborted();
      return assignmentPage(value, id);
    },
    async read(id: string, signal: AbortSignal, before?: { created_at: string; id: string }) {
      const current = authorize();
      signal.throwIfAborted();
      const result = await employeeWorkflowRequest(
        controller,
{
          name: 'admin_report_conversation_v1',
          args: {
            p_report_id: id,
            p_before_at: before?.created_at ?? null,
            p_before_id: before?.id ?? null,
            p_limit: 20,
          },
        },
        () => {
          current();
          signal.throwIfAborted();
        },
      );
      current();
      signal.throwIfAborted();
      const page = reportConversationPage(result);
      const extra = result as {
        report_id: unknown;
        waiting_request_id: unknown;
        escalation: unknown;
      };
      if (
        extra.report_id !== id ||
        !(extra.waiting_request_id === null || reportUuid(extra.waiting_request_id)) ||
        page.items.some((item) => item.report_id !== id)
      )
        throw Error('Conversation could not be verified.');
      const escalation = extra.escalation as null | {
        id: string;
        reason: string;
        created_at: string;
      };
      if (
        escalation !== null &&
        (!escalation ||
          !reportUuid(escalation.id) ||
          typeof escalation.reason !== 'string' ||
          escalation.reason.length > 2000 ||
          typeof escalation.created_at !== 'string' ||
          !Number.isFinite(Date.parse(escalation.created_at)))
      )
        throw Error('Escalation could not be verified.');
      return { ...page, waiting: extra.waiting_request_id !== null, escalation };
    },
    async request(
      reportId: string,
      question: string,
      followUp: string | null,
      kind: Exclude<Intent['kind'], 'decision'> = 'information',
      assignment?: Assignment,
    ) {
      const current = authorize(true);
      if (
        kind === 'assignment' &&
        (!assignment ||
          !reportUuid(assignment.target) ||
          !(assignment.expectedOwner === null || reportUuid(assignment.expectedOwner)) ||
          !(
            assignment.expectedUpdatedAt === null ||
            Number.isFinite(Date.parse(assignment.expectedUpdatedAt))
          ))
      )
        throw Error('Assignment is incomplete. Refresh the record.');
      if (running.has(controller)) throw Error('A request is still finishing.');
      const prior = pendingReportRequest(controller);
      if (
        prior &&
        (prior.kind !== kind ||
          prior.reportId !== reportId ||
          prior.question !== question ||
          prior.followUp !== followUp ||
          JSON.stringify(prior.assignment) !== JSON.stringify(assignment))
      )
        throw Error('Retry the unconfirmed request before preparing another.');
      const intent =
        prior ??
        Object.freeze({
          kind,
          reportId,
          question,
          followUp,
          key: crypto.randomUUID(),
          ...(assignment ? { assignment: Object.freeze({ ...assignment }) } : {}),
          session: controller.getSnapshot().session!,
        });
      intents.set(controller, intent);
      running.add(controller);
      try {
        const result = await employeeWorkflowRequest(
          controller,
{
            name:
              kind === 'assignment'
                ? 'admin_assign_report_v1'
                : kind === 'information'
                  ? 'admin_request_report_information_v1'
                  : 'admin_escalate_report_workflow_v1',
            args:
              kind === 'assignment'
                ? {
                    p_report_id: reportId,
                    p_command_id: intent.key,
                    p_target: intent.assignment?.target,
                    p_expected_owner: intent.assignment?.expectedOwner,
                    p_expected_updated_at: intent.assignment?.expectedUpdatedAt,
                    p_reason: question,
                  }
                : kind === 'escalation'
                  ? { p_report_id: reportId, p_command_id: intent.key, p_reason: question }
                  : {
                      p_report_id: reportId,
                      p_request_id: intent.key,
                      p_question: question,
                      p_follow_up: followUp,
                    },
          },
          current,
        );
        current();
        const receipt = reportConversationReceipt(result, intent.key, reportId);
        if (
          kind === 'assignment' &&
          (result as { assigned_to?: unknown }).assigned_to !== intent.assignment?.target
        )
          throw Error('Assignment receipt could not be verified.');
        intents.delete(controller);
        return receipt;
      } catch (error) {
        const status = error && typeof error === 'object' && 'status' in error ? error.status : 0;
        if ([400, 401, 403, 404, 409, 422].includes(Number(status))) intents.delete(controller);
        throw error;
      } finally {
        running.delete(controller);
      }
    },
  };
}
