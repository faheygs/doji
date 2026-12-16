import { portalRouteFor } from '../../../../infra/doji-orchestrator/src/portal-read';
import {
  moderationRequest,
  validModerationInput,
  type ModerationInput,
} from './moderation-command-contracts';
import { validIdeaInput, type IdeaInput } from './idea-command';
import { validSafetyCommand, type SafetyCommand } from './safety-command';
import type { RecoveryDraft } from './decision-recovery';

function mapped(path: string, body: Record<string, unknown>) {
  const url = new URL(path, 'https://portal.invalid');
  const route = portalRouteFor(url);
  if (!route || route.method !== 'POST') throw Error('Decision route unavailable.');
  return { name: route.rpc, args: route.args(url, body) };
}
export function moderationRecoveryDraft(input: ModerationInput): RecoveryDraft {
  if (!validModerationInput(input) || !['decision', 'appeal'].includes(input.kind))
    throw Error('Invalid moderation decision.');
  const request = moderationRequest(input);
  return {
    kind: input.kind === 'appeal' ? 'appeal' : 'report',
    id: input.id,
    requestId: input.key,
    ...mapped(request.path, request.body),
  };
}
export function ideaRecoveryDraft(input: IdeaInput): RecoveryDraft {
  if (!validIdeaInput(input) || !['approved', 'rejected'].includes(input.action))
    throw Error('Invalid submission decision.');
  return {
    kind: 'suggestion',
    id: input.id,
    requestId: input.key,
    ...mapped('/portal/admin/editorial-command', {
      kind: 'suggestions',
      action: input.action,
      id: input.id,
      version: input.version,
      input: {},
      reason: input.reason,
      idempotencyKey: input.key,
    }),
  };
}
export function safetyRecoveryDraft(input: SafetyCommand): RecoveryDraft {
  if (!validSafetyCommand(input)) throw Error('Invalid removal action.');
  return {
    kind: 'removal',
    id: input.p_id,
    requestId: input.p_command_id,
    name: 'admin_safety_removal_command_v1',
    args: { ...input },
  };
}
