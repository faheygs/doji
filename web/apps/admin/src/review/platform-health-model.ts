import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import type { evaluate, HealthState } from '../../../../../website/admin-portal/health-model.mts';
import { progressChecks } from './platform-progress-checks';
import { serverHealthCurrent } from '../../../../packages/portal-data/src/server-health';
import { gatewayCurrent } from '../../../../packages/portal-data/src/gateway-health';
import { requestInvestigationCheck } from './request-investigation-check';

export type HealthSection = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type HealthCheck = {
  id: string;
  name: string;
  state: HealthState;
  label: string;
  detail: string;
  action: string;
  section: HealthSection;
  observedAt?: string | null | undefined;
};
const destinations: Record<string, { name: string; action: string; section: HealthSection }> = {
  'Realtime delivery · last 5 minutes': {
    name: 'Live-update speed',
    action: 'View delivery',
    section: 2,
  },
  'Updates waiting to publish': {
    name: 'Live-update backlog',
    action: 'View delivery',
    section: 2,
  },
  'Notification processing': {
    name: 'Notification processing',
    action: 'View delivery',
    section: 2,
  },
  'Apple notification authorization': {
    name: 'Apple push connection',
    action: 'View delivery',
    section: 2,
  },
  'Server health guardrail': { name: 'Delivery guardrail', action: 'View delivery', section: 2 },
  'App errors · Sentry last 24 hours': {
    name: 'App errors',
    action: 'Review app issues',
    section: 1,
  },
  'Recent Doji delivery · last 24 hours': {
    name: 'Recent Doji delivery',
    action: 'Review Doji history',
    section: 2,
  },
};
const fresh = (at: string | null | undefined, now: number, future = 60000) => {
  const time = Date.parse(at ?? '');
  return Number.isFinite(time) && time <= now + future && now - time <= 180000;
};
export const needsAttention = (check: HealthCheck) =>
  ['watch', 'degraded', 'critical'].includes(check.state);
const priority: Record<HealthState, number> = {
  critical: 0,
  degraded: 1,
  watch: 2,
  unknown: 3,
  healthy: 4,
};

/** Presentation of existing evidence only: no new thresholds, requests or remediation commands. */
export function healthChecks(
  assessment: ReturnType<typeof evaluate>,
  data: EmployeeHealth | undefined,
  now: number,
): HealthCheck[] {
  const checks: HealthCheck[] = assessment.signals.map((signal) => {
    const target = destinations[signal.name] ?? {
      name: signal.name,
      action: 'View coverage',
      section: 6 as const,
    };
    return {
      ...signal,
      ...target,
      id: signal.name,
      observedAt:
        target.section === 1
          ? data?.sentry.observed_at
          : target.section === 2 && !signal.name.startsWith('Recent')
            ? data?.operational.checked_at
            : undefined,
    };
  });
  const workflows = data?.workflows;
  const gateway = data?.gateway_health, currentGateway = gatewayCurrent(gateway, now);
  const gatewayRows = gateway?.status === 'ready' ? gateway.rows : [];
  const gatewayProblem = gatewayRows.some(row => row.errors || row.throttled) || gateway?.history?.some(row => !row.recovered_at);
  const gatewayEmpty = !gatewayRows.length || gatewayRows.some(row => !row.count || row.unknown);
  checks.push({ id: 'gateway-speed', name: 'Request speed & gateway', section: 3, action: 'Review gateway measurements',
    state: !currentGateway ? 'unknown' : gatewayProblem ? 'watch' : gatewayEmpty ? 'unknown' : 'healthy',
    label: !currentGateway ? 'Not verified' : gatewayProblem ? 'Needs review' : gatewayEmpty ? 'Incomplete traffic coverage' : 'No errors observed',
    detail: 'Server duration, failures and cache results. Device/network delays are outside this measurement.', observedAt: gateway?.attempted_at });
  const server = data?.server_health;
  const serverCurrent = serverHealthCurrent(server, now);
  const serverRows = server?.status === 'ready' ? server.rows : [];
  const serverProblems = serverRows.filter(row => ['failed', 'throttled'].includes(row.outcome)).reduce((sum, row) => sum + row.count, 0);
  const rejected = serverRows.filter(row => row.outcome === 'rejected').reduce((sum, row) => sum + row.count, 0);
  const unrecovered = server?.history?.some(row => !row.recovered_at) === true;
  checks.push({ id: 'server-requests', name: 'Requests & sign-ins', section: 3, action: 'Review server outcomes',
    state: !serverCurrent ? 'unknown' : serverProblems || rejected || unrecovered ? 'watch' : !serverRows.length || serverRows.some(row => row.outcome === 'unknown') ? 'unknown' : 'healthy',
    label: !serverCurrent ? 'Not verified' : serverProblems ? `${serverProblems} errors or rate limits` : unrecovered ? 'No recovery observed' : rejected ? `${rejected} rejected requests` : !serverRows.length ? 'No recorded requests' : 'No errors observed',
    detail: 'Bounded gateway and authentication logs. Rejections are separate from service failures; missing traffic is not an all-clear.', observedAt: server?.attempted_at });
  const workflowCurrent = fresh(workflows?.observed_at, now) && workflows?.enabled === true;
  const failures =
    workflows?.hours
      .filter((row) => row.outcome === 'failed')
      .reduce((sum, row) => sum + row.attempts, 0) ?? 0;
  const attempts = workflows?.hours.reduce((sum, row) => sum + row.attempts, 0) ?? 0;
  const deferred =
    workflows?.hours
      .filter((row) => row.outcome === 'deferred')
      .reduce((sum, row) => sum + row.attempts, 0) ?? 0;
  checks.push({
    id: 'backend',
    name: 'Backend & cleanup',
    section: 3,
    action: 'Review backend attempts',
    state:
      !workflowCurrent || !attempts
        ? 'unknown'
        : failures
          ? 'watch'
          : deferred
            ? 'unknown'
            : 'healthy',
    label: !workflows
      ? 'Unavailable'
      : !fresh(workflows.observed_at, now)
        ? 'Outdated'
        : !workflows.enabled
          ? 'Not enabled'
          : !attempts
            ? 'No recorded attempts'
            : failures
              ? `${failures} failed attempts`
              : deferred
                ? `${deferred} deferred attempts`
                : 'No failed attempts recorded',
    detail: workflowCurrent
      ? deferred
        ? 'Deferred work is not completed work. Review the latest receipts for progress.'
        : 'Current hour and previous 23 hours. Attempts include retries; a past failure may have recovered.'
      : 'Current backend processing cannot be verified.',
    observedAt: workflows?.observed_at,
  });
  const monitors = data?.monitor_history;
  const monitorCurrent =
    monitors?.status === 'ready' &&
    monitors.latest.every((row) => fresh(row.observed_at, now, 30000));
  const monitorFailures = monitorCurrent && monitors.latest.some((row) => row.state !== 'healthy');
  checks.push({
    id: 'monitors',
    name: 'Health monitors',
    section: 4,
    action: 'Review monitor incidents',
    state: !monitorCurrent ? 'unknown' : monitorFailures ? 'watch' : 'healthy',
    label:
      monitors?.status === 'disabled'
        ? 'Not enabled'
        : !monitorCurrent
          ? 'Not verified'
          : monitorFailures
            ? 'Check needs attention'
            : 'Measured checks passed',
    detail:
      'Platform and independent checks. Incident history keeps recovery separate from a changed issue.',
  });
  return [...checks, requestInvestigationCheck(data?.request_investigation, now), ...progressChecks(data, now)]
    .sort((a, b) => priority[a.state] - priority[b.state]);
}
