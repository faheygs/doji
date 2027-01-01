// Portal-only resource adapter. The SQL bridge resolves/rechecks the exact
// employee on every request. Signing dependencies stay server-side; neither
// Supabase Auth tokens nor unrestricted storage/realtime keys reach the browser.
const fail = (status = 403) => Object.assign(Error('Employee resource unavailable'), { status });
import { record } from './portal-contracts.mts';
import { healthVersions } from './employee-health-contracts.mts';
import type {
  EmployeeApplication,
  EmployeeActor,
  EmployeeCommand,
  SignStorage,
  SignRealtime,
} from './employee-contracts.mts';
const uuid = (v: unknown): v is string =>
  typeof v === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
export function validEvidence(bucket: unknown, path: unknown) {
  return (
    typeof bucket === 'string' &&
    ['post-media', 'avatars', 'moderation-evidence'].includes(bucket) &&
    typeof path === 'string' &&
    path.length > 0 &&
    path.length <= 1024 &&
    !/[\x00-\x1f\x7f%?#\\]/.test(path) &&
    !path.split('/').some((p) => !p || p === '.' || p === '..') &&
    (bucket !== 'moderation-evidence' ||
      (/^[a-f0-9-]{36}\/original$/.test(path) && uuid(path.split('/')[0])))
  );
}
export interface EmployeeResourceConfig<Actor = EmployeeActor> {
  employeeDirectoryEnabled?: boolean;
  employeeAccessEnabled?: boolean;
  staffWorkflowEnabled?: boolean;
  healthEventsEnabled?: boolean;
  storageOrigin: string;
  signStorage: SignStorage;
  signRealtime: SignRealtime;
  health?: (actor: Actor, signal: AbortSignal) => Promise<unknown>;
  healthSummary?: (actor: Actor, signal: AbortSignal) => Promise<unknown>;
}
export function createEmployeeResources<Actor = EmployeeActor>(
  application: EmployeeApplication<Actor>,
  {
    storageOrigin,
    signStorage,
    signRealtime,
    health,
    healthSummary,
    staffWorkflowEnabled = false,
    healthEventsEnabled = false,
    employeeAccessEnabled = false,
    employeeDirectoryEnabled = false,
  }: EmployeeResourceConfig<Actor>,
) {
  if (
    typeof application?.authorize !== 'function' ||
    typeof application?.command !== 'function' ||
    typeof signStorage !== 'function' ||
    typeof signRealtime !== 'function' ||
    !/^https:\/\/[a-z]{20}\.supabase\.co$/.test(storageOrigin)
  )
    throw fail(503);
  return Object.freeze({
    authorize: (actor: Actor, signal: AbortSignal) => application.authorize(actor, signal),
    async command(actor: Actor, input: EmployeeCommand, signal: AbortSignal) {
      if (input?.name === 'portal_platform_health_summary_v1') {
        if (!input.args || Object.keys(input.args).length) throw fail(400);
        if (typeof healthSummary !== 'function') throw fail(503);
        return healthSummary(actor, signal);
      }
      if (input?.name === 'portal_platform_health_v1') {
        if (!input.args || Object.keys(input.args).length) throw fail(400);
        if (typeof health !== 'function') throw fail(503);
        return health(actor, signal);
      }
      if (input?.name === 'portal_sign_evidence_v1') {
        const args = input.args;
        if (
          !args ||
          Object.keys(args).length !== 2 ||
          typeof args.bucket !== 'string' ||
          typeof args.path !== 'string' ||
          !validEvidence(args.bucket, args.path)
        )
          throw fail(400);
        const authorized = await application.command(
          actor,
          {
            name: 'portal_evidence_authorization_v1',
            args: { p_bucket: args.bucket, p_path: args.path },
          },
          signal,
        );
        if (
          !record(authorized) ||
          authorized.bucket !== args.bucket ||
          authorized.path !== args.path ||
          authorized.expiresIn !== 300
        )
          throw fail();
        signal.throwIfAborted();
        const signed = await signStorage(
          { bucket: authorized.bucket, path: authorized.path, expiresIn: 300 },
          signal,
        );
        signal.throwIfAborted();
        // Require the exact authorized object, not merely the same bucket/origin.
        const url = new URL(signed),
          expected =
            '/storage/v1/object/sign/' +
            args.bucket +
            '/' +
            args.path.split('/').map(encodeURIComponent).join('/');
        if (
          url.origin !== storageOrigin ||
          url.pathname !== expected ||
          url.username ||
          url.password ||
          url.hash ||
          !url.searchParams.get('token')
        )
          throw fail(503);
        return { signedUrl: url.href, expiresIn: 300 };
      }
      if (input?.name === 'portal_realtime_token_v1') {
        if (!input.args || Object.keys(input.args).length) throw fail(400);
        // Workflow-only reviewers need no moderation grant. This is the current
        // server-authorized employee session, never browser-supplied permissions.
        const operator =
          staffWorkflowEnabled || healthEventsEnabled || employeeAccessEnabled || employeeDirectoryEnabled
            ? await application.authorize(actor, signal)
            : null;
        if (
          (staffWorkflowEnabled || healthEventsEnabled || employeeAccessEnabled || employeeDirectoryEnabled) &&
          (!record(operator) ||
            !uuid(operator.user_id) ||
            !record(operator.capabilities) ||
            typeof operator.capabilities.moderation_read !== 'boolean')
        )
          throw fail();
        const moderation =
          record(operator) &&
          record(operator.capabilities) &&
          operator.capabilities.moderation_read === true;
        const capability =
          staffWorkflowEnabled || healthEventsEnabled || employeeAccessEnabled || employeeDirectoryEnabled
            ? {
                userId: record(operator) ? operator.user_id : null,
                isAdmin: true,
                authorizedPostIds: [],
              }
            : await application.command(
                actor,
                { name: 'get_admin_realtime_token_capabilities', args: {} },
                signal,
              );
        if (
          !record(capability) ||
          !uuid(capability.userId) ||
          capability.isAdmin !== true ||
          !Array.isArray(capability.authorizedPostIds) ||
          capability.authorizedPostIds.length
        )
          throw fail();
        signal.throwIfAborted();
        // Preserve existing admin channels and TTL. Never accept channels from UI.
        const channels = staffWorkflowEnabled
          ? await application.command(
              actor,
              { name: 'get_admin_staff_event_channels_v1', args: {} },
              signal,
            )
          : [];
        const allowed = ['moderation', 'restricted', 'ideas', 'business', 'privacy'].map(
          (k) => `staff:workflow:${k}`,
        );
        if (
          !Array.isArray(channels) ||
          channels.length > 5 ||
          new Set(channels).size !== channels.length ||
          !channels.every((c) => allowed.includes(c))
        )
          throw fail();
        const operations =
          healthEventsEnabled &&
          record(operator) &&
          record(operator.capabilities) &&
          operator.capabilities.operations_read === true;
        if (operations)
          healthVersions(
            await application.command(
              actor,
              { name: 'get_admin_health_feed_v1', args: {} },
              signal,
            ),
          );
        const accessChannels = employeeAccessEnabled
          ? await application.command(actor, { name: 'employee_access_channels_v1', args: {} }, signal)
          : [];
        const peopleChannels = employeeDirectoryEnabled
          ? await application.command(actor, { name: 'employee_people_channels_v1', args: {} }, signal) : [];
        if (!Array.isArray(peopleChannels) || (employeeDirectoryEnabled &&
          (peopleChannels.length !== 1 || peopleChannels[0] !== 'staff:access:people'))) throw fail();
        const personalAccess = `staff:access:${capability.userId}`;
        const accessAdmin = record(operator) && record(operator.capabilities) && operator.capabilities.operator_manage === true;
        if (!Array.isArray(accessChannels) || accessChannels.length > 2 ||
          new Set(accessChannels).size !== accessChannels.length ||
          !accessChannels.every(c => c === personalAccess || (accessAdmin && c === 'staff:access:directory')) ||
          (employeeAccessEnabled && !accessChannels.includes(personalAccess))) throw fail();
        if (staffWorkflowEnabled && !channels.length && !operations && !accessChannels.length && !peopleChannels.length) throw fail();
        // Both fresh reads must agree before legacy moderation topics are granted.
        const legacyChannels =
          (!staffWorkflowEnabled && !healthEventsEnabled && !employeeAccessEnabled && !employeeDirectoryEnabled) ||
          (moderation && (!staffWorkflowEnabled || channels.includes('staff:workflow:moderation')));
        if (!legacyChannels && !channels.length && !operations && !accessChannels.length && !peopleChannels.length) throw fail();
        signal.throwIfAborted();
        const request = await signRealtime(
          {
            clientId: capability.userId,
            ttl: 900000,
            capability: {
              ...(legacyChannels
                ? { 'doji:global': ['subscribe'], 'moderation:global': ['subscribe'] }
                : {}),
              ...Object.fromEntries(channels.map((c) => [c, ['subscribe']])),
              ...Object.fromEntries(accessChannels.map((c) => [c, ['subscribe']])),
              ...Object.fromEntries(peopleChannels.map((c) => [c, ['subscribe']])),
              ...(operations ? { 'staff:health:operations': ['subscribe'] } : {}),
            },
          },
          signal,
        );
        signal.throwIfAborted();
        // Signing can race revocation. Recheck the original authority before releasing a grant.
        if (employeeAccessEnabled || employeeDirectoryEnabled) {
          const fresh = await application.authorize(actor, signal);
          if (!record(fresh) || !record(operator) || fresh.user_id !== operator.user_id ||
            JSON.stringify(fresh.capabilities) !== JSON.stringify(operator.capabilities)) throw fail();
        }
        return request;
      }
      // These intermediate authorizations are not standalone browser operations.
      if (
        ['portal_evidence_authorization_v1', 'get_admin_realtime_token_capabilities', 'employee_people_channels_v1'].includes(
          input?.name,
        )
      )
        throw fail();
      return application.command(actor, input, signal);
    },
  });
}
