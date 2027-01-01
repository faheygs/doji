import { investigationCurrent, type RequestInvestigation } from '../../../../packages/portal-data/src/request-investigation';
import type { HealthCheck } from './platform-health-model';

/** Summarize existing evidence; no new measurement or recovery inference. */
export function requestInvestigationCheck(data: RequestInvestigation | undefined, now: number): HealthCheck {
  const rows = data?.rows ?? [];
  const unresolved = data?.history?.some(item => !item.recovered_at);
  const problem = rows.some(row => row.errors || row.throttled || row.relay_delays || row.max_ms >= 1500);
  const incomplete = !rows.length || rows.some(row => row.unknown || !row.successes);
  const current = investigationCurrent(data, now);
  return {
    id: 'request-investigation', name: 'Slow & failed requests', section: 3,
    action: 'Investigate requests', observedAt: data?.attempted_at,
    state: !current ? 'unknown' : problem || unresolved ? 'watch' : incomplete ? 'unknown' : 'healthy',
    label: !current ? 'Not verified' : problem ? 'Needs review' : unresolved ? 'No recovery observed'
      : incomplete ? 'Incomplete traffic coverage' : 'No problems observed',
    detail: 'Operation-level failures, slow requests and recovery. Missing traffic does not clear earlier problems.',
  };
}
