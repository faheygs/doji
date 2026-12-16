import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { invalidatePortalAreas, portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type {
  RecoveryDraft,
  RecoveryIntent,
  RecoveryKind,
} from '@doji/portal-data/decision-recovery';

/** Restoring a record only reads its journal. Execution is always an explicit user action. */
export function useDecisionRecovery(
  controller: EmployeeSessionController,
  kind: RecoveryKind,
  id?: string,
) {
  const sessionState = controller.getSnapshot(),
    session = sessionState.session;
  const enabled = !!controller.decisionRecovery && !!id && !!session;
  const key = session
    ? portalKey(session, kind === 'suggestion' ? 'work' : 'safety', {
        record: 'decision-recovery',
        kind,
        id: id ?? '',
      })
    : ['decision-recovery-disabled'];
  const scope = useMemo(
    () => ({
      controller,
      session,
      kind,
      id,
      abort: new AbortController(),
      running: false,
      draft: null as RecoveryDraft | null,
    }),
    [controller, session, kind, id],
  );
  const [progress, setProgress] = useState({ scope, busy: false, failed: false, completed: 0 });
  const state = progress.scope === scope ? progress : { busy: false, failed: false, completed: 0 };
  useEffect(() => {
    scope.abort = new AbortController();
    return () => {
      scope.abort.abort();
      scope.draft = null;
    };
  }, [scope]);
  const query = useQuery(
    {
      queryKey: key,
      enabled,
      retry: false,
      refetchOnMount: 'always',
      queryFn: ({ signal }) =>
        controller.decisionRecovery!({ action: 'read', kind, id: id! }, signal),
    },
    sessionState.cache ?? undefined,
  );
  const intent = query.data;
  useEffect(() => {
    if (
      state.busy ||
      scope.running ||
      !scope.draft ||
      intent?.requestId !== scope.draft.requestId ||
      !['confirmed', 'rejected'].includes(intent.state)
    )
      return;
    scope.draft = null;
    setProgress((previous) => ({
      scope,
      busy: false,
      failed: false,
      completed: previous.completed + (intent.state === 'confirmed' ? 1 : 0),
    }));
  }, [scope, intent, state.busy]);
  const uncertain = enabled && !state.busy && (intent?.state === 'prepared' || !!scope.draft);
  const blocked =
    enabled &&
    (query.isPending ||
      query.isError ||
      query.fetchStatus === 'paused' ||
      intent?.state === 'rejected' ||
      (state.failed && !scope.draft));
  const message = !enabled
    ? ''
    : query.isPending
      ? 'Checking the previous action…'
      : query.isError || (state.failed && !uncertain)
        ? 'The previous action could not be verified. Refresh the record before continuing.'
        : uncertain
          ? 'The outcome is unconfirmed. Retry only the identical action; do not submit a different decision.'
          : intent?.state === 'confirmed'
            ? 'Action recorded. Current record requested.'
            : intent?.state === 'rejected'
              ? 'Action was not accepted. Refresh the record before continuing.'
              : '';
  const current = () => !scope.abort.signal.aborted && controller.getSnapshot().session === session;
  async function store(value: RecoveryIntent | null) {
    if (!current()) return;
    sessionState.cache!.setQueryData(key, value);
    if (value?.state === 'confirmed')
      await invalidatePortalAreas(sessionState.cache!, session!, ['work', 'safety', 'audit']).catch(
        () => {},
      );
  }
  async function submit(draft?: RecoveryDraft) {
    // Dialogs await a fresh record before saving. Their captured handler can
    // outlive a background read, so use current cache state, not that render's flag.
    if (
      !enabled ||
      !current() ||
      scope.running ||
      blocked ||
      sessionState.cache?.getQueryState(key)?.fetchStatus !== 'idle'
    )
      return;
    if (draft && (draft.kind !== kind || draft.id !== id)) return;
    if (!scope.draft && intent?.state === 'prepared')
      scope.draft = {
        kind,
        id: id!,
        requestId: intent.requestId,
        name: intent.name,
        args: intent.args,
      };
    // An already prepared intent takes precedence over a changed form or new key.
    if (!scope.draft && intent?.state !== 'prepared' && draft) scope.draft = structuredClone(draft);
    if (!scope.draft && intent?.state !== 'prepared') return;
    scope.running = true;
    setProgress({ scope, busy: true, failed: false, completed: state.completed });
    try {
      const recover = controller.decisionRecovery!,
        signal = scope.abort.signal;
      let next = intent;
      if (next && next.state !== 'prepared' && !next.acknowledged) {
        await recover({ action: 'acknowledge', kind, id: id!, requestId: next.requestId }, signal);
        next = null;
      }
      if (next?.state !== 'prepared')
        next = await recover({ action: 'prepare', ...scope.draft! }, signal);
      await store(next);
      if (!current()) return;
      if (next?.state === 'prepared')
        next = await recover(
          { action: 'execute', kind, id: id!, requestId: next.requestId },
          signal,
        );
      await store(next);
      if (!current()) return;
      scope.draft = null;
      setProgress({
        scope,
        busy: false,
        failed: false,
        completed: state.completed + (next?.state === 'confirmed' ? 1 : 0),
      });
      return next?.state === 'confirmed' || undefined;
    } catch {
      if (current()) setProgress({ scope, busy: false, failed: true, completed: state.completed });
    } finally {
      scope.running = false;
    }
  }
  function refreshed() {
    if (!enabled || !current() || scope.running) return false;
    // Only a rejected result can be acknowledged here. A read never proves that
    // an uncertain write failed, so refreshing cannot clear a prepared intent.
    scope.running = true;
    void (async () => {
      try {
        if (intent?.state === 'rejected')
          await controller.decisionRecovery!(
            { action: 'acknowledge', kind, id: id!, requestId: intent.requestId },
            scope.abort.signal,
          );
        const result = await query.refetch();
        if (current() && !result.isError) {
          if (result.data?.state === 'confirmed' || result.data?.state === 'rejected')
            scope.draft = null;
          setProgress({ scope, busy: false, failed: false, completed: state.completed });
        }
      } finally {
        scope.running = false;
      }
    })().catch(() => {
      if (current()) setProgress({ scope, busy: false, failed: true, completed: state.completed });
    });
    return false;
  }
  return {
    enabled,
    busy: enabled && (state.busy || query.isPending),
    uncertain,
    blocked,
    message,
    completed: state.completed,
    submit,
    refreshed,
  };
}
