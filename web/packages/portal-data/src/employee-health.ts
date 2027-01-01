import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';
import type { EmployeeSessionController } from './employee-session';
import { workflowSnapshot } from './workflow-health';
import { platformProgress } from './platform-progress';
import { completionHealth } from './completion-health';
import { completionInvestigation } from './completion-investigation';
import { monitorHistory } from './monitor-history';
import { serverHealth } from './server-health';
import { gatewayHealth } from './gateway-health';
import { requestInvestigation } from './request-investigation';
import {
  mobileWorkflowRead,
  mobileWorkflowCountsRead,
} from '../../../../infra/portal-identity/mobile-workflow-read.mts';

const text = (v: unknown, limit = 500) => (typeof v === 'string' ? v.slice(0, limit) : null);
const date = (v: unknown) =>
  typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null;
const metric = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const boolean = (v: unknown) => (typeof v === 'boolean' ? v : null);
const operationalMetrics = [
  'realtime_p95_ms_5m',
  'realtime_max_ms_5m',
  'realtime_sample_count_5m',
  'realtime_over_5s_5m',
  'outbox_overdue',
  'outbox_exhausted',
  'push_stale_shards',
  'push_exhausted_shards',
  'apns_provider_credential_errors',
] as const;
const historyMetrics = [
  'realtime_p95_ms',
  'realtime_max_ms',
  'realtime_sample_count',
  'realtime_over_5s',
  'outbox_total',
  'outbox_unpublished',
  'outbox_exhausted',
  'push_shards_total',
  'push_shards_completed',
  'push_shards_expired',
  'push_shards_exhausted',
  'participant_count',
  'post_count',
] as const;
function metrics<K extends string>(value: Record<string, unknown>, keys: readonly K[]) {
  return Object.fromEntries(keys.map((key) => [key, metric(value[key])])) as Record<
    K,
    number | null
  >;
}
function issueLink(value: unknown) {
  if (typeof value !== 'string' || value.length > 1000) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^(?:[a-z0-9-]+\.)*sentry\.io$/i.test(url.hostname) &&
      /^\/(?:organizations\/[a-z0-9-]+\/)?issues\/\d+\/?$/.test(url.pathname)
      ? url.origin + url.pathname
      : null;
  } catch {
    return null;
  }
}
/** Project only the bounded aggregate contract; never retain raw provider envelopes. */
export function healthSnapshot(value: unknown) {
  if (!record(value) || !record(value.operational) || !record(value.sentry))
    throw Error('Invalid health snapshot.');
  const op = value.operational,
    source = value.sentry;
  const validIssues =
    Array.isArray(source.issues) && source.issues.length <= 25 && source.issues.every(record);
  if (Array.isArray(source.issues) && source.issues.length > 25)
    throw Error('Unbounded issue response.');
  const issues = validIssues
    ? (source.issues as Record<string, unknown>[]).map((issue) => ({
        id: text(issue.id, 80),
        title: text(issue.title) || 'Production issue',
        project: text(issue.project, 100),
        level: text(issue.level, 30),
        status: text(issue.status, 30),
        event_count: metric(issue.event_count),
        affected_users: metric(issue.affected_users),
        first_seen: date(issue.first_seen),
        last_seen: date(issue.last_seen),
        permalink: issueLink(issue.permalink),
      }))
    : [];
  return {
    generated_at: date(value.generated_at),
    request_investigation: import.meta.env?.MODE === 'connected' ? { status: 'disabled' as const }
      : requestInvestigation(record(value.workflows) ? value.workflows.request_investigation : undefined),
    gateway_health: import.meta.env?.MODE === 'connected' ? { status: 'disabled' as const }
      : gatewayHealth(record(value.workflows) ? value.workflows.gateway_health : undefined),
    server_health: import.meta.env?.MODE === 'connected' ? { status: 'disabled' as const }
      : serverHealth(record(value.workflows) ? value.workflows.server_health : undefined),
    health_events_enabled: boolean(value.health_events_enabled),
    workflows: workflowSnapshot(value.workflows),
    ...(import.meta.env?.MODE === 'connected'
      ? {}
      : {
          completion_investigation: completionInvestigation(
            record(value.workflows) ? value.workflows.completion_investigation : undefined,
          ),
        }),
    // Match the existing disabled result without bundling Staging parsers in the retained entry.
    completion:
      import.meta.env?.MODE === 'connected'
        ? { status: 'disabled' as const }
        : completionHealth(record(value.workflows) ? value.workflows.completion : undefined),
    // The retained production entry does not ship the Staging-only progress contract.
    progress:
      import.meta.env?.MODE === 'connected'
        ? {
            readiness: { status: 'disabled' as const },
            cleanup: { status: 'disabled' as const },
            details: { status: 'disabled' as const },
          }
        : platformProgress(record(value.workflows) ? value.workflows.progress : undefined),
    monitor_history: monitorHistory(value.monitor_history),
    mobile_workflows:
      import.meta.env?.MODE === 'connected'
        ? mobileWorkflowCountsRead(value.mobile_workflows)
        : mobileWorkflowRead(value.mobile_workflows),
    operational: {
      ...metrics(op, operationalMetrics),
      available: op.available === true,
      healthy: boolean(op.healthy),
      checked_at: date(op.checked_at),
    },
    sentry: {
      configured: boolean(source.configured),
      available: source.available === true && validIssues && date(source.observed_at) !== null,
      observed_at: date(source.observed_at),
      upstream_status: metric(source.upstream_status),
      failure: ['timeout', 'http', 'network', 'invalid_response'].includes(String(source.failure))
        ? String(source.failure)
        : null,
      phase: ['headers', 'body', 'response'].includes(String(source.phase))
        ? String(source.phase)
        : null,
      attempted_at: date(source.attempted_at),
      elapsed_ms: metric(source.elapsed_ms),
      issues,
    },
  };
}
export function healthHistory(value: unknown) {
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    value.items.length > 12 ||
    !value.items.every((row) => record(row) && uuid(row.daily_event_id))
  )
    throw Error('Invalid Doji health history.');
  const ids = new Set<string>();
  return value.items.map((row: Record<string, unknown>) => {
    const id = row.daily_event_id as string;
    if (ids.has(id)) throw Error('Duplicate Doji health summary.');
    ids.add(id);
    return {
      ...metrics(row, historyMetrics),
      daily_event_id: id,
      title: text(row.title) || 'Doji',
      healthy: boolean(row.healthy),
      fires_at: date(row.fires_at),
      closes_at: date(row.closes_at),
      observed_through: date(row.observed_through),
      finalized_at: date(row.finalized_at),
      captured_at: date(row.captured_at),
    };
  });
}
export const readEmployeeHealth = (controller: EmployeeSessionController, signal: AbortSignal) =>
  controller.read(
    'operations_read',
    '/portal/admin/platform-health',
    undefined,
    healthSnapshot,
    signal,
  );
export const readEmployeeHealthHistory = (
  controller: EmployeeSessionController,
  signal: AbortSignal,
) =>
  controller.read(
    'operations_read',
    '/portal/admin/platform-health-history?limit=12',
    undefined,
    healthHistory,
    signal,
  );
export type EmployeeHealth = ReturnType<typeof healthSnapshot>;
export type EmployeeHealthHistory = ReturnType<typeof healthHistory>;

/** Explain the observation, not an inferred app outage or a healthy zero. */
export function sentryReadProblem(
  source: EmployeeHealth['sentry'] | undefined,
  failed: boolean,
  current: boolean,
) {
  if (failed) return 'The platform-health read failed. Retry to reconnect.';
  if (!source) return 'No Sentry observation has been received.';
  if (source.configured === false) return 'Sentry monitoring is not configured for this portal.';
  if (source.upstream_status === 401 || source.upstream_status === 403)
    return 'Sentry rejected the monitoring connection. Check its service credentials and project access.';
  if (source.upstream_status === 429)
    return 'Sentry temporarily rate-limited the monitoring connection.';
  if (source.upstream_status && source.upstream_status >= 400)
    return `Sentry returned HTTP ${source.upstream_status}. The monitoring read is unavailable.`;
  if (source.failure === 'timeout')
    return source.phase === 'body'
      ? 'Sentry started responding but did not finish in time. Retry the monitoring read.'
      : 'Sentry did not respond in time. Retry the monitoring read; this does not mean the app is down.';
  if (source.failure === 'network')
    return 'The monitoring service could not reach Sentry. Retry the monitoring read.';
  if (source.failure === 'invalid_response')
    return 'Sentry returned an incomplete or unexpected response. The monitoring result could not be verified.';
  if (!source.observed_at)
    return 'The monitoring service has not supplied a verified Sentry observation time.';
  if (!source.available)
    return 'The Sentry monitoring response is unavailable or could not be verified.';
  if (!current) return 'The last Sentry observation is outdated. Retry to check current issues.';
  return null;
}
