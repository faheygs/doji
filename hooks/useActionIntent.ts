import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { captureProfileAccount, useAuthStore } from '../stores/useAuthStore';
import { isDefiniteActionRejection } from '../lib/actionFeedback';
import { newCommandId } from '../lib/idempotency';

type Intent<T> = {
  input: T;
  commandId: string;
  account: ReturnType<typeof captureProfileAccount>;
  state: 'sending' | 'uncertain';
  promise?: Promise<unknown>;
};

function immutableCopy<T>(input: T): T {
  const copy = JSON.parse(JSON.stringify(input)) as T;
  const freeze = (value: unknown) => {
    if (!value || typeof value !== 'object') return;
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  };
  freeze(copy);
  return copy;
}

/** Memory-only, account-lifetime-fenced recovery. Never schedules a write or persists input. */
export function useActionIntent<T>(scope: string) {
  const client = useQueryClient();
  const userId = useAuthStore((s) => s.session?.user.id);
  const queryKey = useMemo(() => ['actionIntent', userId, scope], [userId, scope]);
  const query = useQuery<Intent<T> | null>({
    queryKey,
    queryFn: () => null,
    enabled: false,
    initialData: null,
    gcTime: Infinity,
  });
  useEffect(
    () => () => {
      const cached = client.getQueryCache().find({ queryKey, exact: true });
      if ((cached?.getObserversCount() ?? 0) <= 1 && !cached?.state.data) {
        client.removeQueries({ queryKey, exact: true });
      }
    },
    [client, queryKey],
  );
  const read = () => {
    const entry = client.getQueryData<Intent<T> | null>(queryKey);
    return entry?.account.isCurrent() ? entry : null;
  };
  const entry = query.data?.account.isCurrent() ? query.data : null;
  return {
    pendingInput: entry?.input,
    uncertain: entry?.state === 'uncertain',
    locked: Boolean(entry),
    async run<R>(
      input: T,
      send: (
        input: T,
        commandId: string,
        isCurrent: () => boolean,
        retrying: boolean,
      ) => Promise<R>,
      options?: { commandId?: string; rejected?: (error: unknown) => boolean },
    ): Promise<R> {
      const account = captureProfileAccount();
      if (!userId || account.userId !== userId || !account.isCurrent())
        throw new Error('Not authenticated');
      const existing = read();
      if (existing?.state === 'sending') {
        if (JSON.stringify(existing.input) === JSON.stringify(input) && existing.promise) {
          return existing.promise as Promise<R>;
        }
        throw new Error('This action is already in progress.');
      }
      if (existing && JSON.stringify(existing.input) !== JSON.stringify(input)) {
        throw new Error('Retry the original request before making another change.');
      }
      const intent: Intent<T> = existing ?? {
        input: immutableCopy(input),
        account,
        state: 'sending',
        commandId: options?.commandId ?? newCommandId(scope.split(':')[0]),
      };
      const promise = Promise.resolve().then(async () => {
        try {
          if (!intent.account.isCurrent())
            throw new Error('The account changed before this action finished.');
          const result = await send(
            intent.input,
            intent.commandId,
            intent.account.isCurrent,
            Boolean(existing),
          );
          if (!intent.account.isCurrent())
            throw new Error('The account changed before this action finished.');
          if (client.getQueryCache().find({ queryKey, exact: true })?.getObserversCount())
            client.setQueryData(queryKey, null);
          else client.removeQueries({ queryKey, exact: true });
          return result;
        } catch (error) {
          if (intent.account.isCurrent()) {
            client.setQueryData(
              queryKey,
              !existing && (isDefiniteActionRejection(error) || options?.rejected?.(error))
                ? null
                : { ...intent, state: 'uncertain', promise: undefined },
            );
          }
          throw error;
        }
      });
      client.setQueryData(queryKey, { ...intent, state: 'sending', promise });
      return promise;
    },
  };
}
