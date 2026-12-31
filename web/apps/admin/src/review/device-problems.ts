import type { EmployeeHealth } from '@doji/portal-data/employee-health';

export type DeviceHistoryTarget = { kind: 'account' | 'submission'; journey: string };
const labels: Record<string, string> = {
  sign_in: 'Sign in', sign_up: 'Create account', session_restore: 'Restore session',
  session_refresh: 'Renew session', profile_save: 'Save profile', upload: 'Photo upload',
  submit: 'Submission', receipt: 'Submission receipt', feed: 'Feed display',
};
type Problem = { journey: string; platform: string; label: string; state: string; recovered: boolean; at: number };

export function deviceProblems(data: EmployeeHealth['mobile_workflows'], kind: DeviceHistoryTarget['kind']): Problem[] {
  const history = kind === 'account' ? data.account_history : data.submission_history;
  if (data.status !== 'ready' || history?.status !== 'ready') return [];
  return history.rows.flatMap((row): Problem[] => {
    const last = row.events.at(-1);
    if (!last) return [];
    if (kind === 'account' && !['failed', 'unconfirmed', 'confirmed'].includes(last.outcome)) return [];
    if (kind === 'account' && !row.events.some(event => event.outcome === 'failed' || event.outcome === 'unconfirmed')) return [];
    // Submission recovery belongs to the failed stage, not the whole Doji transaction.
    const recovered = 'recovered_at' in row ? !!row.recovered_at : last.outcome === 'confirmed';
    return [{ journey: row.journey, platform: row.platform,
      label: labels['phase' in row && typeof row.phase === 'string' ? row.phase : last.phase]!, recovered,
      state: recovered ? (kind === 'submission' ? 'Stage recovered' : 'Recovered')
        : last.outcome === 'unconfirmed' ? 'Result unconfirmed' : 'No recovery reported',
      at: last.observedAt }];
  }).sort((a, b) => Number(a.recovered) - Number(b.recovered) || b.at - a.at);
}
