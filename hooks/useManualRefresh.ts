import { useCallback, useEffect, useRef, useState } from 'react';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { useReadAvailability } from './useReadAvailability';

type Refetch = (options?: { cancelRefetch?: boolean }) => Promise<unknown>;

/** Keeps native pull-to-refresh UI separate from silent background reconciliation. */
export function useManualRefresh(refetch: Refetch) {
  const [refreshing, setRefreshing] = useState(false);
  const available = useReadAvailability();
  const work = useRef<Promise<unknown> | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    if (!available) stop.current?.();
  }, [available]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; stop.current?.(); };
  }, []);

  const handleRefresh = useCallback(async () => {
    if (!onlineManager.isOnline() || !focusManager.isFocused()) return;
    if (work.current) return;
    setRefreshing(true);
    let pending: Promise<unknown>;
    try { pending = Promise.resolve(refetch({ cancelRefetch: false })); }
    catch (error) { pending = Promise.reject(error); }
    work.current = pending;
    // Query state owns errors and eventual reconciliation. The gesture neither
    // cancels a shared read nor waits indefinitely for a paused refetch promise.
    void pending.then(() => { work.current = null; }, () => { work.current = null; });
    let timer: ReturnType<typeof setTimeout> | undefined;
    await new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        if (stop.current === finish) stop.current = null;
        resolve();
      };
      stop.current = finish;
      timer = setTimeout(finish, 2_500);
      void pending.then(finish, finish);
    });
    if (mounted.current && stop.current === null) {
      setRefreshing(false);
    }
  }, [refetch]);

  return { refreshing: refreshing && available, handleRefresh };
}
