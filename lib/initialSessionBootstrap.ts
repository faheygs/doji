import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { accountFailure, accountOperation } from './accountMonitoring';
import { observeRefreshAuthEvent } from './sessionRefreshMonitoring';

export function observeSessionChanges(callback: (event: AuthChangeEvent, session: Session | null) => void) {
  return (event: AuthChangeEvent, session: Session | null) => {
    observeRefreshAuthEvent(event);
    callback(event, session);
  };
}

type SessionLoader = () => Promise<Session | null>;
const observations = new WeakMap<Promise<Session | null>, ReturnType<ReturnType<typeof accountOperation>['begin']>>();

export type SessionBootstrapObserver = {
  onSession: (session: Session | null) => void;
  onError: (error: unknown) => void;
  onTimeout: () => void;
};

/**
 * Supabase restores its persisted session behind an internal auth lock. Startup
 * consumers must share that work; concurrent getSession calls can otherwise queue
 * behind the same stalled lock and keep the app on its native splash indefinitely.
 */
export function createInitialSessionBootstrap(loadSession: SessionLoader) {
  const monitoring = accountOperation('session_restore');
  let inFlight: Promise<Session | null> | null = null;

  return {
    get(): Promise<Session | null> {
      if (inFlight) return inFlight;

      const observation = monitoring.begin();
      const request = Promise.resolve().then(loadSession).then(session => {
        observation.finish(session ? 'confirmed' : 'signed_out');
        return session;
      }, error => {
        observation.finish(accountFailure(error));
        throw error;
      });
      inFlight = request;
      observations.set(request, observation);
      void request.catch(() => {
        // A real failure may be retried. A merely slow request remains shared so a
        // retry cannot create another waiter behind the same Supabase auth lock.
        if (inFlight === request) inFlight = null;
      });
      return request;
    },
  };
}

export function observeSessionBootstrap(
  request: Promise<Session | null>,
  timeoutMs: number,
  observer: SessionBootstrapObserver,
) {
  let active = true;
  const timeout = setTimeout(() => {
    if (active) {
      observations.get(request)?.finish('unconfirmed');
      observer.onTimeout();
    }
  }, timeoutMs);

  void request.then(
    (session) => {
      clearTimeout(timeout);
      if (active) observer.onSession(session);
    },
    (error: unknown) => {
      clearTimeout(timeout);
      if (active) observer.onError(error);
    },
  );

  return () => {
    active = false;
    clearTimeout(timeout);
  };
}

export const initialSessionBootstrap = createInitialSessionBootstrap(async () => {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
});
