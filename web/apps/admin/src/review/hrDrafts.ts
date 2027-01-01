import type { PortalSession } from '@doji/portal-data';
import type { HrKind, OnboardingDetails } from '@doji/portal-data/employee-hr';

export type HrEdit = { data: OnboardingDetails; revision: number };
// HR drafts remain memory-only and cannot cross an employee session boundary.
const drafts = new WeakMap<PortalSession, Map<string, HrEdit>>();
const newIds = new WeakMap<PortalSession, string>();
export function newHrId(session: PortalSession) {
  let id = newIds.get(session);
  if (!id) { id = crypto.randomUUID(); newIds.set(session, id); }
  return id;
}
export function hrDraft(session: PortalSession, kind: HrKind, target: string) {
  return drafts.get(session)?.get(`${kind}:${target}`) ?? null;
}
export function retainHrDraft(session: PortalSession, kind: HrKind, target: string, draft: HrEdit | null) {
  let entries = drafts.get(session);
  if (!entries) { entries = new Map(); drafts.set(session, entries); }
  if (draft) entries.set(`${kind}:${target}`, structuredClone(draft));
  else entries.delete(`${kind}:${target}`);
}
export function clearHrDraft(session: PortalSession, kind: HrKind, target: string) {
  retainHrDraft(session, kind, target, null);
  if (newIds.get(session) === target) newIds.delete(session);
}
