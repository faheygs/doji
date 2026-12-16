import type { Realtime, TokenRequest } from 'ably';
import { record, uuid } from '../../../../../website/admin-portal/workflow-contracts.mts';

/** Subscribe only to exact server-signed employee channels on the existing socket. */
export function privateAccessSubscriber(client: () => Realtime | null, employeeId: string,
  isAdmin: boolean, current: () => boolean, reconcile: () => void) {
  const subscribed = new Set<string>();
  return async (grant: TokenRequest) => {
    const caps: unknown = JSON.parse(grant.capability || '{}');
    if (!record(caps)) return;
    for (const name of [`staff:access:${employeeId}`, ...(isAdmin ? ['staff:access:directory'] : [])]) {
      if (!current() || subscribed.has(name) || !Array.isArray(caps[name]) || !caps[name].includes('subscribe')) continue;
      const socket = client();
      if (!socket) return;
      subscribed.add(name);
      const channel = socket.channels.get(name, { params: { rewind: '2m' } });
      channel.on('attached', () => { if (current()) reconcile(); });
      await channel.subscribe(message => {
        if (!current() || !record(message.data) || !uuid(message.data.aggregateId)) return;
        const personal = name !== 'staff:access:directory';
        if (message.name !== (personal ? 'employee.access.changed' : 'employee.directory.changed') ||
          (personal && message.data.aggregateId !== employeeId)) return;
        reconcile();
      });
    }
  };
}
