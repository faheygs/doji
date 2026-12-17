import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { AccessInput } from '@doji/portal-data/employee-access';
import type { PortalSession } from '@doji/portal-data';

export type AccessDraft = AccessInput extends infer T ? T extends AccessInput ? Omit<T, 'requestId' | 'reason'> : never : never;
type Pending = { input: AccessInput; title: string };
const uncertain = new WeakMap<PortalSession, Pending>();
export function retainAccess(session: PortalSession, pending?: Pending) {
  if (pending) uncertain.set(session, pending); else uncertain.delete(session);
}
export function pendingAccess(controller: EmployeeSessionController) {
  const session = controller.getSnapshot().session;
  return session ? uncertain.get(session) : undefined;
}
