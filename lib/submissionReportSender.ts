import { validSubmissionReport } from '../contracts/submissionReporting';
import type { SubmissionReportQueue } from './submissionReportQueue';

type Context = { session: string; token: string; platform: 'ios' | 'android' };
type Dependencies = {
  queue: SubmissionReportQueue;
  current(): Context | null;
  available(): boolean;
  id(): string;
  now(): number;
  fetch: typeof fetch;
  persist?(): Promise<boolean>;
};
/** Staging-only reporting. A one-shot wake exists only while evidence is pending, never a heartbeat. */
export function createSubmissionReportSender(deps: Dependencies) {
  let disposed = false,
    busy = false,
    nextAt = 0,
    countAt = 0,
    failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let scheduledAt = 0;
  let controller: AbortController | undefined;
  const session = deps.current()?.session;
  const schedule = () => {
    if (disposed || !deps.available()) {
      clearTimeout(timer);
      timer = undefined;
      return;
    }
    if (busy || !deps.queue.hasWork()) return;
    if (!session || deps.current()?.session !== session) return;
    const due = failures || deps.queue.hasObservations() ? nextAt : Math.max(nextAt, countAt);
    const wake = Math.max(deps.now() + 1000, due);
    if (timer && scheduledAt <= wake) return;
    clearTimeout(timer);
    scheduledAt = wake;
    timer = setTimeout(() => {
      timer = undefined;
      void send();
    }, wake - deps.now());
  };
  const send = async () => {
    if (disposed || busy || !deps.available()) return;
    const context = deps.current();
    if (!context || context.session !== session) return;
    const batch = deps.queue.batch(deps.id, context.platform, deps.now());
    if (!batch || !validSubmissionReport(batch, deps.now())) return;
    busy = true;
    const active = new AbortController();
    controller = active;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let accepted = false;
    try {
      accepted = await Promise.race([
        Promise.resolve()
          .then(async () => {
            if (deps.persist && !(await deps.persist())) return false;
            if (disposed || active.signal.aborted || deps.current()?.session !== session)
              return false;
            const response = await deps.fetch(
              'https://ohrcupagdoilkwhecict.supabase.co/functions/v1/mobile-workflow-report',
              {
                method: 'POST',
                redirect: 'error',
                signal: active.signal,
                headers: {
                  authorization: `Bearer ${context.token}`,
                  'content-type': 'application/json',
                },
                body: JSON.stringify(batch),
              },
            );
            void response.body?.cancel().catch(() => undefined);
            return response.status === 204;
          })
          .catch(() => false),
        new Promise<boolean>((resolve) => {
          timeout = setTimeout(() => {
            active.abort();
            resolve(false);
          }, 2000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
      active.abort();
      controller = undefined;
      busy = false;
    }
    if (disposed || deps.current()?.session !== session) return;
    if (accepted) {
      deps.queue.acknowledge(batch.id);
      await deps.persist?.();
      failures = 0;
      countAt = deps.now() + 900000;
    } else failures += 1;
    // Retry telemetry only, with the identical body/key. Never replay a member command.
    nextAt = deps.now() + Math.min(900000, 60000 * 2 ** Math.min(failures, 4));
    schedule();
  };
  return {
    changed: schedule,
    dispose() {
      disposed = true;
      clearTimeout(timer);
      controller?.abort();
    },
  };
}
