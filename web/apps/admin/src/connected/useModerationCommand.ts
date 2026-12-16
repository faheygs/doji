import { useEffect, useRef, useState } from 'react';
import { invalidatePortalAreas } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { validModerationInput, type ModerationInput } from '@doji/portal-data/moderation-command';
import { recalledModeration, rememberModeration } from './moderation-recovery';
import { moderationRecoveryDraft } from '@doji/portal-data/decision-recovery-drafts';
import { useDecisionRecovery } from './useDecisionRecovery';

const uncertainMessage =
  'The outcome is unconfirmed. Only the identical action can be retried; do not submit a different decision.';
export function useModerationCommand(controller: EmployeeSessionController, recoveryId?: string) {
  const [kind, id] = (recoveryId ?? '').split(':');
  const recovery = useDecisionRecovery(controller, kind === 'appeal' ? 'appeal' : 'report', id);
  const scope = useRef<AbortController | null>(null),
    running = useRef(false);
  const ownerSession = useRef(controller.getSnapshot().session);
  const pending = useRef<ModerationInput | null>(
    recalledModeration(ownerSession.current, recoveryId),
  );
  const [completed, setCompleted] = useState(0);
  const [state, setState] = useState({
    busy: false,
    uncertain: !!pending.current,
    blocked: false,
    message: pending.current ? uncertainMessage : '',
  });
  useEffect(() => {
    const abort = new AbortController();
    scope.current = abort;
    return () => abort.abort();
  }, [controller]);
  async function submit(input?: Omit<ModerationInput, 'key'>) {
    const abort = scope.current,
      session = controller.getSnapshot();
    if (
      !abort ||
      abort.signal.aborted ||
      running.current ||
      state.blocked ||
      !session.session ||
      session.session !== ownerSession.current
    )
      return;
    if (!pending.current && input)
      pending.current = Object.freeze({ ...input, key: crypto.randomUUID() });
    const intent = pending.current;
    if (!intent || !validModerationInput(intent)) {
      pending.current = null;
      rememberModeration(session.session, recoveryId, null);
      return;
    }
    rememberModeration(session.session, recoveryId, intent);
    const current = () =>
      !abort.signal.aborted && controller.getSnapshot().session === session.session;
    running.current = true;
    setState({ busy: true, uncertain: false, blocked: false, message: '' });
    try {
      await controller.moderate(intent, abort.signal);
      if (!current()) return;
      pending.current = null;
      rememberModeration(session.session, recoveryId, null);
      await invalidatePortalAreas(session.cache!, session.session, [
        'work',
        'safety',
        'audit',
      ]).catch(() => {});
      if (current()) {
        setCompleted((value) => value + 1);
        setState({
          busy: false,
          uncertain: false,
          blocked: false,
          message: 'Action recorded. Current case data has been requested.',
        });
        return true;
      }
    } catch (error) {
      if (!current()) return;
      const status =
        error && typeof error === 'object' && 'status' in error ? Number(error.status) : 0;
      const rejected = [400, 401, 403, 404, 409, 422].includes(status);
      if (rejected) {
        pending.current = null;
        rememberModeration(session.session, recoveryId, null);
      }
      setState({
        busy: false,
        uncertain: !rejected,
        blocked: rejected,
        message: rejected
          ? 'Action was not accepted. Refresh the case before continuing.'
          : uncertainMessage,
      });
    } finally {
      running.current = false;
    }
  }
  return {
    completed: completed + recovery.completed,
    ...state,
    ...(recovery.enabled
      ? {
          busy: state.busy || recovery.busy,
          uncertain: state.uncertain || recovery.uncertain,
          blocked: state.blocked || recovery.blocked,
          message: recovery.message || state.message,
        }
      : {}),
    submit: (input?: Omit<ModerationInput, 'key'>) => {
      if (recovery.enabled && (!input || ['decision', 'appeal'].includes(input.kind)))
        return recovery.submit(
          input ? moderationRecoveryDraft({ ...input, key: crypto.randomUUID() }) : undefined,
        );
      if (recovery.enabled && (recovery.busy || recovery.uncertain || recovery.blocked))
        return Promise.resolve(undefined);
      return submit(input);
    },
    refreshed: () => {
      if (recovery.enabled && (recovery.blocked || recovery.uncertain)) return recovery.refreshed();
      // These legacy commands have no expected revision. A changed read is not proof of receipt.
      if (running.current || pending.current) return false;
      setState({ busy: false, uncertain: false, blocked: false, message: '' });
      return true;
    },
  };
}
