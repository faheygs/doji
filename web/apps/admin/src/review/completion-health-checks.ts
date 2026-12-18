import type { CompletionHealth } from '../../../../packages/portal-data/src/completion-health';
import { progressFresh } from '../../../../packages/portal-data/src/platform-progress';
import type { HealthCheck } from './platform-health-model';

export function completionChecks(data: CompletionHealth | undefined, now: number): HealthCheck[] {
  const fresh = data && 'observed_at' in data && progressFresh(data.observed_at, now);
  const ready = fresh && data.status === 'ready';
  const unknown =
    !fresh && data && 'observed_at' in data
      ? 'Outdated'
      : data?.status === 'disabled'
        ? 'Not enabled'
        : data?.status === 'unsupported'
          ? 'Policy needs verification'
          : data?.status === 'empty'
            ? 'No Doji to check'
            : 'Unavailable';
  const completions = ready && data.checked > 0;
  const issues = ready ? data.missing + data.mismatched + data.duplicate : 0;
  return [
    {
      id: 'confirmed-completions',
      name: 'Confirmed completions',
      section: 3,
      action: 'Review completions',
      state: !completions
        ? 'unknown'
        : data.invalid
          ? 'watch'
          : data.limited
            ? 'unknown'
            : 'healthy',
      label: !ready
        ? unknown
        : !completions
          ? 'No completions yet'
          : data.invalid
            ? 'Check completion records'
            : `${data.checked}${data.limited ? '+' : ''} server-confirmed`,
      detail: 'Latest Doji. Committed completion records, not upload attempts or device reports.',
      observedAt: data && 'observed_at' in data ? data.observed_at : null,
    },
    {
      id: 'completion-rewards',
      name: 'Completion rewards',
      section: 3,
      action: 'Review rewards',
      state: !completions
        ? 'unknown'
        : issues
          ? 'watch'
          : data.unverified || data.limited
            ? 'unknown'
            : 'healthy',
      label: !ready
        ? unknown
        : !completions
          ? 'No rewards to check'
          : issues
            ? `${issues} need review`
            : data.unverified || data.limited
              ? 'Partially verified'
              : 'Reward entries match',
      detail: 'Completion Sparks receipts and ledger entries. No balance adjustments are made.',
      observedAt: data && 'observed_at' in data ? data.observed_at : null,
    },
  ];
}
