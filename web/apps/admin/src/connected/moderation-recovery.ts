import type { ModerationInput } from '@doji/portal-data/moderation-command';

// Identity/epoch objects are replaced on lock/logout. Unconfirmed commands never
// cross that boundary or persist to browser storage, even for the same employee.
const pending = new WeakMap<object, Map<string, ModerationInput>>();
export function recalledModeration(session: object | null, record: string | undefined) {
  return session && record ? (pending.get(session)?.get(record) ?? null) : null;
}
export function rememberModeration(
  session: object,
  record: string | undefined,
  input: ModerationInput | null,
) {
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
