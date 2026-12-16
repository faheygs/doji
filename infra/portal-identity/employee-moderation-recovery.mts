import { createEmployeeApplicationAdapter } from './employee-application-adapter.mts';
import {
  employeeSharedStagingClient,
  employeeSharedIssuerClient,
  employeeStagingProject,
} from './employee-contracts.mts';
import type { EmployeeActor, PortalExecute } from './employee-contracts.mts';
import { record } from './portal-contracts.mts';
import { employeeRecoverySql } from './employee-recovery-contracts.mts';

export { employeeRecoverySql } from './employee-recovery-contracts.mts';
const recoveryUnavailable = (status: number) =>
  Object.assign(Error('Decision recovery unavailable'), { status });
const recoveryUuid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);

// Registered only through the default-off employee application wrapper, inside
// the existing session, CSRF, request-deadline and lease-fenced HTTP boundary.
export function createEmployeeModerationRecovery(
  execute: PortalExecute,
  options: {
    enabled?: boolean;
    environment?: string;
    project?: string;
  } = {},
) {
  const enabled =
    options.enabled === true &&
    options.environment === 'staging' &&
    options.project === employeeStagingProject;
  const application = createEmployeeApplicationAdapter(execute, {
    identity: {
      clientId: employeeSharedStagingClient,
      issuerClientId: employeeSharedIssuerClient,
    },
  });
  return async (actor: EmployeeActor, input: unknown, signal: AbortSignal): Promise<unknown> => {
    if (!enabled) throw recoveryUnavailable(403);
    if (!signal || signal.aborted) throw recoveryUnavailable(503);
    if (
      !record(input) ||
      Object.keys(input).some(
        (key) => !['action', 'kind', 'id', 'requestId', 'name', 'args'].includes(key),
      ) ||
      !['prepare', 'read', 'execute', 'acknowledge', 'cancel'].includes(String(input.action)) ||
      !['report', 'appeal', 'removal', 'suggestion'].includes(String(input.kind)) ||
      !recoveryUuid(input.id)
    )
      throw recoveryUnavailable(400);
    const { action, kind, id, requestId = null, name = null, args = null } = input;
    if (
      action === 'read'
        ? requestId !== null || name !== null || args !== null
        : !recoveryUuid(requestId)
    )
      throw recoveryUnavailable(400);
    if (
      action === 'prepare'
        ? typeof name !== 'string' || !record(args)
        : name !== null || args !== null
    )
      throw recoveryUnavailable(400);
    let encoded: string | null = null;
    try {
      encoded = args === null ? null : JSON.stringify(args);
    } catch {
      throw recoveryUnavailable(400);
    }
    if (encoded !== null && new TextEncoder().encode(encoded).length > 16000)
      throw recoveryUnavailable(400);
    // The normal verifier supplies this actor; reject an expired captured actor
    // again after I/O rather than releasing a protected result to a stale caller.
    const current = () =>
      Number.isFinite(actor?.expiresAtSeconds) && actor.expiresAtSeconds > Date.now() / 1000;
    if (!current()) throw recoveryUnavailable(401);
    try {
      await application.authorize(actor, signal);
      if (!current() || signal.aborted) throw recoveryUnavailable(401);
      const result = await execute(
        'doji_employee_application',
        employeeRecoverySql,
        [
          actor.issuer,
          actor.audience,
          actor.subject,
          actor.sessionId,
          true,
          String(action),
          String(kind),
          id,
          requestId as string | null,
          name as string | null,
          encoded,
        ],
        signal,
      );
      if (!current() || signal.aborted) throw recoveryUnavailable(401);
      return result;
    } catch (error) {
      const codes: Record<string, number> = {
        '42501': 403,
        '22023': 400,
        '22P02': 400,
        PT409: 409,
        '55000': 409,
      };
      const status =
        record(error) && typeof error.code === 'string'
          ? codes[error.code]
          : record(error) && [400, 401, 403, 404, 409].includes(Number(error.status))
            ? Number(error.status)
            : undefined;
      throw recoveryUnavailable(status ?? 503);
    }
  };
}
