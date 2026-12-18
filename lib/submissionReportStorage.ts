import AsyncStorage from '@react-native-async-storage/async-storage';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex } from '@noble/hashes/utils';
import { validSubmissionReport } from '../contracts/submissionReporting';
import { SubmissionReportQueue, type ReportQueueSnapshot } from './submissionReportQueue';

const KEY = '@doji/staging-workflow-outbox:v1';
const LIMIT = 32768;
type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'>;
const exact = (value: object, keys: string) => Object.keys(value).sort().join(',') === keys;
function decode(raw: string, owner: string): ReportQueueSnapshot | null {
  if (raw.length > LIMIT) return null;
  try {
    const v = JSON.parse(raw);
    if (!v || !exact(v, 'owner,queue,version') || v.version !== 1 || v.owner !== owner) return null;
    const q = v.queue;
    if (!q || !exact(q, 'pending,waiting,waitingSince')) return null;
    for (const batch of [q.pending, q.waiting]) {
      if (batch !== null && (!batch || !validSubmissionReport(batch, batch.issuedAt))) return null;
    }
    if (
      q.waiting
        ? !Number.isSafeInteger(q.waitingSince) ||
          q.waitingSince > q.waiting.issuedAt ||
          q.waitingSince < q.waiting.issuedAt - 86400000
        : q.waitingSince !== null
    )
      return null;
    return q as ReportQueueSnapshot;
  } catch {
    return null;
  }
}

/** Single storage lane prevents a previous account's late write from restoring erased data. */
export class SubmissionReportStorage {
  private owner: string | null | undefined;
  private epoch = 0;
  private lane: Promise<unknown> = Promise.resolve();
  constructor(
    private storage: Storage,
    private now = Date.now,
  ) {}
  private run<T>(action: () => Promise<T>): Promise<T> {
    const result = this.lane.then(action, action);
    this.lane = result.catch(() => undefined);
    return result;
  }
  account(account: string | null): void {
    const next = account === null ? null : bytesToHex(sha256(`doji-staging-workflow:${account}`));
    if (this.owner === next) return;
    const known = this.owner !== undefined;
    this.owner = next;
    this.epoch += 1;
    // First authenticated startup must inspect the saved owner before deciding to delete it.
    if (known || next === null)
      void this.run(() => this.storage.removeItem(KEY)).catch(() => undefined);
  }
  open(account: string, platform: 'ios' | 'android', queue: SubmissionReportQueue) {
    this.account(account);
    const owner = this.owner!,
      epoch = this.epoch;
    let closed = false,
      loaded = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const current = () => !closed && epoch === this.epoch;
    const load = async () => {
      if (loaded) return;
      if (!current()) return;
      const raw = await this.storage.getItem(KEY);
      if (!current()) return;
      const saved = raw ? decode(raw, owner) : null;
      if (
        saved &&
        [saved.pending, saved.waiting].every((b) => b === null || b.platform === platform)
      ) {
        queue.restore(saved, this.now());
      } else if (raw) await this.storage.removeItem(KEY);
      loaded = true;
    };
    const ready = this.run(load);
    const write = () =>
      this.run(async () => {
        await load();
        if (!current()) return false;
        const snapshot = queue.snapshot(platform, this.now());
        clearTimeout(expiry);
        if (!snapshot.pending && !snapshot.waiting) {
          await this.storage.removeItem(KEY);
        } else {
          const raw = JSON.stringify({ version: 1, owner, queue: snapshot });
          if (raw.length > LIMIT || !decode(raw, owner)) return false;
          await this.storage.setItem(KEY, raw);
          const deadlines = [
            snapshot.pending?.issuedAt,
            snapshot.waitingSince,
            ...(snapshot.pending?.observations.map((e) => e.observedAt) ?? []),
          ].filter((v): v is number => typeof v === 'number');
          expiry = setTimeout(
            () => {
              void save();
            },
            Math.max(1, Math.min(...deadlines) + 86400001 - this.now()),
          );
        }
        return current();
      }).catch(() => false);
    let saving: Promise<boolean> | undefined, dirty = false;
    // Coalesce bursts into one current write and one latest snapshot, not an unbounded I/O queue.
    const save = (): Promise<boolean> => {
      dirty = true;
      return saving ??= (async () => {
        let ok = false;
        do { dirty = false; ok = await write(); } while (dirty && current());
        return ok;
      })().finally(() => { saving = undefined; });
    };
    return {
      ready,
      save,
      close: () => {
        closed = true;
        clearTimeout(expiry);
      },
    };
  }
}
export const submissionReportStorage = new SubmissionReportStorage(AsyncStorage);
export function stagingSubmissionReportingEnabled(): boolean {
  return (
    process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED === 'true' &&
    process.env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT === 'staging' &&
    process.env.EXPO_PUBLIC_SUPABASE_URL === 'https://ohrcupagdoilkwhecict.supabase.co'
  );
}
