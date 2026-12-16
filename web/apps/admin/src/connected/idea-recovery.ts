import type { IdeaInput } from '@doji/portal-data/idea-command';

// Keep ambiguous decisions across record navigation, never across login epochs
// or in browser storage. A refreshed record is not a command receipt.
const pending = new WeakMap<object, Map<string, IdeaInput>>();
export function recalledIdea(session: object | null, record: string | undefined) {
  return session && record ? (pending.get(session)?.get(record) ?? null) : null;
}
export function rememberIdea(session: object, record: string | undefined, input: IdeaInput | null) {
  if (!record) return;
  if (!input) {
    pending.get(session)?.delete(record);
    return;
  }
  let records = pending.get(session);
  if (!records) {
    records = new Map();
    pending.set(session, records);
  }
  records.set(record, input);
}
