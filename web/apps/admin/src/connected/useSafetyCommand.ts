import { useEffect, useRef, useState } from 'react';
import { invalidatePortalAreas } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { validSafetyCommand, type SafetyInput } from '@doji/portal-data/safety-command';
import type { SafetyRecord } from '@doji/portal-data/safety-record';
import { recalledSafety, rememberSafety } from './safety-recovery';
import { safetyRecoveryDraft } from '@doji/portal-data/decision-recovery-drafts';
import { useDecisionRecovery } from './useDecisionRecovery';

const uncertainMessage =
  'The outcome is unconfirmed. Retry only the identical action; do not submit a different action.';

/** A timed-out command retains its exact immutable payload and idempotency key. */
export function useSafetyCommand(controller: EmployeeSessionController, id: string) {
  const recovery = useDecisionRecovery(controller, 'removal', id);
  const scope = useRef<AbortController | null>(null);
  const ownerSession = useRef(controller.getSnapshot().session);
  const intent = useRef(recalledSafety(ownerSession.current, id));
  const running = useRef(false);
  const [state, setState] = useState({
    busy: false,
    uncertain: !!intent.current,
    blocked: false,
    message: intent.current ? uncertainMessage : '',
  });
  useEffect(() => {
    const abort = new AbortController();
    scope.current = abort;
    return () => abort.abort();
  }, [controller, id]);
  async function submit(item?: SafetyRecord, input?: SafetyInput) {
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
    if (!intent.current) {
      if (!item?.canWrite || item.id !== id || !input) return;
      const command = Object.freeze({
        p_id: id,
        p_revision: item.revision,
        p_command_id: crypto.randomUUID(),
        p_input: Object.freeze({ ...input }),
      });
      if (!validSafetyCommand(command)) return;
      intent.current = Object.freeze({ command, queue: item.queue });
    }
    const savedIntent = intent.current;
    rememberSafety(session.session, id, savedIntent);
    const current = () =>
      !abort.signal.aborted && controller.getSnapshot().session === session.session;
    running.current = true;
    setState({ busy: true, uncertain: false, blocked: false, message: '' });
    try {
      await controller.changeSafety(savedIntent.command, savedIntent.queue, abort.signal);
      if (!current()) return;
      intent.current = null;
      rememberSafety(session.session, id, null);
      await invalidatePortalAreas(session.cache!, session.session, ['work', 'safety']).catch(
        () => {},
      );
      if (current()) {
        setState({
          busy: false,
          uncertain: false,
          blocked: false,
          message: 'Action recorded. Current case requested.',
        });
        return true;
      }
    } catch (error) {
      if (!current()) return;
      const status =
        error && typeof error === 'object' && 'status' in error ? Number(error.status) : null;
      const rejected = status !== null && [400, 401, 403, 404, 409, 422].includes(status);
      if (rejected) {
        intent.current = null;
        rememberSafety(session.session, id, null);
      }
      setState({
        busy: false,
        uncertain: !rejected,
        blocked: rejected,
        message: rejected
          ? 'This action was not accepted. Refresh the case before continuing.'
          : uncertainMessage,
      });
    } finally {
      running.current = false;
    }
  }
  function refreshed(item: SafetyRecord | undefined) {
    if (running.current || intent.current || !item || item.id !== id) return false;
    setState({ busy: false, uncertain: false, blocked: false, message: '' });
    return true;
  }
  if (recovery.enabled)
    return {
      ...recovery,
      submit: (item?: SafetyRecord, input?: SafetyInput) => {
        if (!item || !input) return recovery.submit();
        if (!item.canWrite || item.id !== id) return Promise.resolve(undefined);
        return recovery.submit(
          safetyRecoveryDraft({
            p_id: id,
            p_revision: item.revision,
            p_command_id: crypto.randomUUID(),
            p_input: input,
          }),
        );
      },
      refreshed: (item: SafetyRecord | undefined) => item?.id === id && recovery.refreshed(),
    };
  return { ...state, submit, refreshed };
}
