import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';
import type { createBusinessOwnership } from './business-claim';

export type RecoveryKind = 'report' | 'appeal' | 'removal' | 'suggestion';
export type RecoveryTarget = Readonly<{ kind: RecoveryKind; id: string }>;
export type RecoveryDraft = RecoveryTarget &
  Readonly<{
    requestId: string;
    name: string;
    args: Readonly<Record<string, unknown>>;
  }>;
export type RecoveryIntent = RecoveryDraft &
  Readonly<{
    state: 'prepared' | 'confirmed' | 'rejected' | 'cancelled';
    receipt: unknown;
    rejection: string | null;
    acknowledged: boolean;
  }>;
export type RecoveryRequest = RecoveryTarget &
  (
    | { action: 'read' }
    | ({ action: 'prepare' } & RecoveryDraft)
    | { action: 'execute' | 'acknowledge' | 'cancel'; requestId: string }
  );
const commands = {
  report: 'admin_decide_report_v3',
  appeal: 'admin_review_moderation_appeal',
  removal: 'admin_safety_removal_command_v1',
  suggestion: 'admin_editorial_command_v1',
};
const fail = () => Error('The saved decision could not be verified. Refresh before continuing.');
export function validRecoveryDraft(draft: RecoveryDraft) {
  const target =
    draft.kind === 'report' ? 'p_report_id' : draft.kind === 'appeal' ? 'p_appeal_id' : 'p_id';
  const key = draft.kind === 'removal' ? 'p_command_id' : 'p_idempotency_key';
  return (
    uuid(draft.id) &&
    uuid(draft.requestId) &&
    commands[draft.kind] === draft.name &&
    record(draft.args) &&
    draft.args[target] === draft.id &&
    draft.args[key] === draft.requestId &&
    (draft.kind !== 'suggestion' ||
      (draft.args.p_kind === 'suggestions' &&
        ['approved', 'rejected'].includes(String(draft.args.p_action))))
  );
}
export function recoveryIntent(value: unknown, request: RecoveryRequest): RecoveryIntent | null {
  if (!record(value) || !Object.hasOwn(value, 'intent')) throw fail();
  if (value.intent === null) {
    if (request.action !== 'read') throw fail();
    return null;
  }
  const item = value.intent;
  if (
    !record(item) ||
    item.kind !== request.kind ||
    item.case_id !== request.id ||
    !uuid(item.request_id) ||
    ('requestId' in request && request.requestId !== item.request_id) ||
    typeof item.command_name !== 'string' ||
    !record(item.args) ||
    !['prepared', 'confirmed', 'rejected', 'cancelled'].includes(String(item.state)) ||
    (item.state === 'confirmed' ? !record(item.receipt) : item.receipt !== null) ||
    (item.state === 'rejected'
      ? !['22023', '22P02', '42501', 'PT409', '55000'].includes(String(item.rejection))
      : item.rejection !== null) ||
    (item.acknowledged_at !== null &&
      (typeof item.acknowledged_at !== 'string' ||
        !Number.isFinite(Date.parse(item.acknowledged_at))))
  )
    throw fail();
  const draft: RecoveryDraft = {
    kind: request.kind,
    id: request.id,
    requestId: item.request_id,
    name: item.command_name,
    args: Object.freeze(structuredClone(item.args)),
  };
  if (!validRecoveryDraft(draft)) throw fail();
  return Object.freeze({
    ...draft,
    state: item.state as RecoveryIntent['state'],
    receipt: item.receipt,
    rejection: item.rejection as string | null,
    acknowledged: item.acknowledged_at !== null,
  });
}

/** Same employee session/CSRF transport; never retries or persists content in the browser. */
export function createDecisionRecovery(options: Parameters<typeof createBusinessOwnership>[0]) {
  return async (input: RecoveryRequest, signal: AbortSignal): Promise<RecoveryIntent | null> => {
    input = structuredClone(input);
    if (
      !uuid(input.id) ||
      !Object.hasOwn(commands, input.kind) ||
      !['read', 'prepare', 'execute', 'acknowledge', 'cancel'].includes(input.action) ||
      ('requestId' in input && !uuid(input.requestId)) ||
      (input.action === 'prepare' && !validRecoveryDraft(input))
    )
      throw fail();
    const captured = options.state().session;
    const current = () => {
      signal.throwIfAborted();
      const state = options.state(),
        caps = state.operator?.capabilities;
      if (
        !captured ||
        state.session !== captured ||
        state.phase !== 'ready' ||
        !(input.kind === 'suggestion' ? caps?.operations_read : caps?.moderation_read) ||
        (input.action !== 'read' &&
          !(input.kind === 'suggestion' ? caps?.operator_manage : caps?.moderation_write))
      )
        throw Object.assign(Error('Employee decision permission required.'), { status: 403 });
      options.transport.assertSessionFresh();
    };
    current();
    const result = await options.transport
      .request('/moderation/recovery', { method: 'POST', body: input })
      .catch(async (error: unknown) => {
        if (record(error) && error.status === 403 && options.state().session === captured)
          await options.restore();
        throw error;
      });
    current();
    if (input.action !== 'read') options.touch();
    return recoveryIntent(result, input);
  };
}
