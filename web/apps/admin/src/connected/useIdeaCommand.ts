import { useEffect, useRef, useState } from 'react';
import { invalidatePortalAreas } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { validIdeaInput, type IdeaInput } from '@doji/portal-data/idea-command';
import { recalledIdea, rememberIdea } from './idea-recovery';
import { ideaRecoveryDraft } from '@doji/portal-data/decision-recovery-drafts';
import { useDecisionRecovery } from './useDecisionRecovery';

const uncertainMessage =
  'The outcome is unconfirmed. Retry only the identical action; do not submit a different decision.';
export function useIdeaCommand(controller: EmployeeSessionController, recoveryId?: string) {
  const recovery = useDecisionRecovery(controller, 'suggestion', recoveryId);
  const scope = useRef<AbortController | null>(null),
    running = useRef(false);
  const ownerSession = useRef(controller.getSnapshot().session);
  const pending = useRef<IdeaInput | null>(recalledIdea(ownerSession.current, recoveryId));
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
  async function submit(input?: Omit<IdeaInput, 'key'>) {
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
    if (!intent || !validIdeaInput(intent)) {
      pending.current = null;
      rememberIdea(session.session, recoveryId, null);
      return;
    }
    rememberIdea(session.session, recoveryId, intent);
    const current = () =>
      !abort.signal.aborted && controller.getSnapshot().session === session.session;
    running.current = true;
    setState({ busy: true, uncertain: false, blocked: false, message: '' });
    try {
      await controller.reviewIdea(intent, abort.signal);
      if (!current()) return;
      pending.current = null;
      rememberIdea(session.session, recoveryId, null);
      await invalidatePortalAreas(session.cache!, session.session, ['work', 'audit']).catch(
        () => {},
      );
      if (current()) {
        setCompleted((value) => value + 1);
        setState({
          busy: false,
          uncertain: false,
          blocked: false,
          message: 'Action recorded. Current record requested.',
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
        rememberIdea(session.session, recoveryId, null);
      }
      setState({
        busy: false,
        uncertain: !rejected,
        blocked: rejected,
        message: rejected
          ? 'Action was not accepted. Refresh the record before continuing.'
          : uncertainMessage,
      });
    } finally {
      running.current = false;
    }
  }
  return {
    ...state,
    ...(recovery.enabled
      ? {
          busy: state.busy || recovery.busy,
          uncertain: state.uncertain || recovery.uncertain,
          blocked: state.blocked || recovery.blocked,
          message: recovery.message || state.message,
        }
      : {}),
    completed: completed + recovery.completed,
    submit: (input?: Omit<IdeaInput, 'key'>) => {
      if (recovery.enabled && (!input || ['approved', 'rejected'].includes(input.action)))
        return recovery.submit(
          input ? ideaRecoveryDraft({ ...input, key: crypto.randomUUID() }) : undefined,
        );
      if (recovery.enabled && (recovery.busy || recovery.uncertain || recovery.blocked))
        return Promise.resolve(undefined);
      return submit(input);
    },
    refreshed: () => {
      if (recovery.enabled && (recovery.blocked || recovery.uncertain)) return recovery.refreshed();
      if (running.current || pending.current) return false;
      setState({ busy: false, uncertain: false, blocked: false, message: '' });
      return true;
    },
  };
}
