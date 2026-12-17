import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import { progressFresh } from '../../../../packages/portal-data/src/platform-progress';
import type { HealthCheck } from './platform-health-model';

export function progressChecks(data: EmployeeHealth | undefined, now: number): HealthCheck[] {
  const ready = data?.progress.readiness,
    clean = data?.progress.cleanup;
  const readyFresh = ready?.status === 'ready' && progressFresh(ready.observed_at, now);
  const cleanFresh = clean?.status === 'ready' && progressFresh(clean.observed_at, now);
  const attention =
    readyFresh &&
    [ready.current, ready.next].some(
      (item) =>
        item &&
        (item.state === 'needs_attention' ||
          ['awaiting_activation', 'elapsed'].includes(item.phase)),
    );
  const limited =
    readyFresh &&
    (!ready.next || [ready.current, ready.next].some((item) => item?.state === 'limited'));
  const receipts = data?.workflows?.receipts.filter((row) => row.workflow === 'maintenance') ?? [];
  const latest = [...receipts].sort(
    (a, b) => Date.parse(b.observed_at) - Date.parse(a.observed_at),
  )[0];
  const failed = cleanFresh && latest?.outcome === 'failed';
  const queued = cleanFresh ? clean.media.count + clean.accounts.count : 0;
  const pending = cleanFresh ? clean.media.pending + clean.accounts.pending : 0;
  const unknownLabel = (status: string | undefined) =>
    status === 'ready' ? 'Outdated' : status === 'disabled' ? 'Not enabled' : 'Unavailable';
  return [
    {
      id: 'doji-readiness',
      name: 'Doji readiness',
      section: 3,
      action: 'Review readiness',
      state: !readyFresh ? 'unknown' : attention ? 'watch' : limited ? 'unknown' : 'healthy',
      label: !readyFresh
        ? unknownLabel(ready?.status)
        : attention
          ? 'Check the Doji'
          : limited
            ? 'Schedule needs review'
            : 'Configuration checked',
      detail:
        'Latest and next occurrence. Checks configuration and live poll content, not phone delivery.',
      observedAt: ready?.status === 'ready' ? ready.observed_at : null,
    },
    {
      id: 'cleanup-progress',
      name: 'Cleanup progress',
      section: 3,
      action: 'Review cleanup',
      state: !cleanFresh
        ? 'unknown'
        : failed
          ? 'watch'
          : pending || clean.media.limited || clean.accounts.limited
            ? 'unknown'
            : 'healthy',
      label: !cleanFresh
        ? unknownLabel(clean?.status)
        : failed
          ? 'Last run failed'
          : pending
            ? 'Work awaiting checks'
            : queued
              ? 'Held or waiting'
              : 'Tracked queues clear',
      detail:
        'Queued media and deleted accounts. Evidence holds remain protected; this is not a full storage inventory.',
      observedAt: clean?.status === 'ready' ? clean.observed_at : null,
    },
  ];
}
