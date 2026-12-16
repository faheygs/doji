import type { SafetyCommand } from '@doji/portal-data/safety-command';
import type { SafetyQueue } from '@doji/portal-data/safety-record';

export type SafetyIntent = Readonly<{ command: SafetyCommand; queue: SafetyQueue }>;
// A newer case revision is not a receipt. Keep the exact intent across navigation,
// but never persist protected content or carry it into another login epoch.
const pending = new WeakMap<object, Map<string, SafetyIntent>>();
export function recalledSafety(session: object | null, id: string) {
  return session ? (pending.get(session)?.get(id) ?? null) : null;
}
export function rememberSafety(session: object, id: string, intent: SafetyIntent | null) {
  if (!intent) {
    pending.get(session)?.delete(id);
    return;
  }
  let records = pending.get(session);
  if (!records) {
    records = new Map();
    pending.set(session, records);
  }
  records.set(id, intent);
}
