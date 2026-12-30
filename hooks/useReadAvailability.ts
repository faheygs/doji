import { useSyncExternalStore } from 'react';
import { focusManager, onlineManager } from '@tanstack/react-query';

const subscribe = (notify: () => void) => {
  const online = onlineManager.subscribe(notify);
  const focus = focusManager.subscribe(notify);
  return () => { online(); focus(); };
};
const snapshot = () => onlineManager.isOnline() && focusManager.isFocused();

/** Uses the existing read lifecycle; never probes the network or queues writes. */
export function useReadAvailability() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
