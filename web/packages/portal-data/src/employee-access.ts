import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';
import { employeeDirectory, employeeRoles, type EmployeeRole } from './employee-team';
import type { EmployeeSessionController } from './employee-session';
import type { createBusinessOwnership } from './business-claim';

export type EmployeeGroup = { id: string; name: string; revision: number; members: string[] };
export const roleLabels: Record<EmployeeRole, string> = {
  super_admin: 'Super administrator', operations: 'Operations', moderator: 'Moderation reviewer',
  legal_reviewer: 'Legal reviewer', business_reviewer: 'Business reviewer',
};
export const roleDescriptions: Record<EmployeeRole, string> = {
  super_admin: 'Full employee administration and workflow access.',
  operations: 'Platform operations, submitted Dojis, moderation, legal and business access.',
  moderator: 'Read and action moderation records. Restricted records require legal access too.',
  legal_reviewer: 'Legal access. Restricted moderation also requires the moderation role.',
  business_reviewer: 'Business application review access.',
};
export function accessSnapshot(value: unknown) {
  const employees = employeeDirectory(value);
  if (!record(value) || !Array.isArray(value.groups) || value.groups.length > 100)
    throw Error('Group membership could not be verified.');
  const groups: EmployeeGroup[] = value.groups.map((g: unknown) => {
    if (!record(g) || !uuid(g.id) || typeof g.name !== 'string' || !g.name.trim() || g.name.length > 80 ||
      !Number.isSafeInteger(g.revision) || Number(g.revision) < 1 || !Array.isArray(g.members) ||
      g.members.length > 100 || !g.members.every(uuid) || new Set(g.members).size !== g.members.length)
      throw Error('Group membership could not be verified.');
    return { id: g.id, name: g.name, revision: Number(g.revision), members: [...g.members] as string[] };
  });
  if (new Set(groups.map(g => g.id)).size !== groups.length) throw Error('Duplicate group.');
  return { employees, groups };
}
export type AccessInput = Readonly<{
  target: string; requestId: string; reason: string;
} & ({ action: 'replace' | 'disable'; expectedVersion: string; roles: EmployeeRole[] } |
  { action: 'create-group' | 'replace-members'; expectedRevision: number | null; name: string; members: string[] })>;
export function validAccessInput(v: AccessInput) {
  if (!record(v) || !uuid(v.target) || !uuid(v.requestId) || typeof v.reason !== 'string' ||
    v.reason !== v.reason.trim() || v.reason.length > 1000) return false;
  if (v.action === 'replace' || v.action === 'disable') return (
    v.reason.length >= 10 && Object.keys(v).sort().join() === 'action,expectedVersion,reason,requestId,roles,target' &&
    typeof v.expectedVersion === 'string' && Number.isFinite(Date.parse(v.expectedVersion)) &&
    Array.isArray(v.roles) && v.roles.length <= 5 && new Set(v.roles).size === v.roles.length &&
    v.roles.every(r => employeeRoles.includes(r)) && (v.action !== 'disable' || v.roles.length === 0)
  );
  return (v.action === 'create-group' || v.action === 'replace-members') &&
    Object.keys(v).sort().join() === 'action,expectedRevision,members,name,reason,requestId,target' &&
    (v.action === 'create-group' ? v.expectedRevision === null : Number.isSafeInteger(v.expectedRevision) && Number(v.expectedRevision) > 0) &&
    typeof v.name === 'string' && v.name.trim().length > 0 && v.name.length <= 80 &&
    Array.isArray(v.members) && v.members.length <= 100 && v.members.every(uuid) && new Set(v.members).size === v.members.length;
}
export function createEmployeeAccessCommand(options: Parameters<typeof createBusinessOwnership>[0]) {
  return async (value: AccessInput, signal: AbortSignal) => {
    const input = structuredClone(value);
    if (!validAccessInput(input)) throw Error('Check the access change and reason.');
    const captured = options.state();
    const current = () => {
      signal.throwIfAborted();
      const now = options.state();
      if (!captured.session || now.session !== captured.session || now.phase !== 'ready' || !now.operator?.capabilities.operator_manage)
        throw Error('Employee access-management permission required.');
      options.transport.assertSessionFresh();
    };
    current();
    const result = await options.transport.request('/administration/command', { method: 'POST', body: { p_input: input } })
      .catch(async (error: unknown) => {
        if (record(error) && error.status === 403 && options.state().session === captured.session) await options.restore();
        throw error;
      });
    current();
    if (!record(result) || result.requestId !== input.requestId || result.target !== input.target ||
      result.action !== input.action || typeof result.replayed !== 'boolean' || !record(result.after))
      throw Error('The access change could not be confirmed.');
    options.touch();
    return { recorded: true as const };
  };
}
export function readEmployeeAccess(controller: EmployeeSessionController, signal: AbortSignal) {
  return controller.read('operator_manage', '/administration/access', {}, accessSnapshot, signal);
}
export function readAccessEmployees(controller: EmployeeSessionController,
  options: { search?: string; after?: string | null; ids?: string[] }, signal: AbortSignal) {
  return controller.read('operator_manage', '/administration/employees', {
    p_search: options.search ?? '', p_after: options.after ?? null, p_ids: options.ids ?? null,
  }, value => {
    const employees = employeeDirectory(value);
    if (!record(value) || typeof value.hasMore !== 'boolean' || (!options.ids && employees.length > 50) ||
      (value.hasMore && employees.length !== 50)) throw Error('Employee search could not be verified.');
    return { employees, hasMore: value.hasMore };
  }, signal);
}
export type AccessHistory = { request_id: string; actor_name: string; action: string; reason: string; occurred_at: string; result: Record<string, unknown> };
export function readAccessHistory(controller: EmployeeSessionController, target: string,
  before: { at: string; id: string } | null, signal: AbortSignal) {
  return controller.read('operator_manage', '/administration/history', {
    p_target: target, p_before_at: before?.at ?? null, p_before_id: before?.id ?? null,
  }, value => {
    if (!record(value) || !Array.isArray(value.items) || value.items.length > 20) throw Error('Access history unavailable.');
    return value.items.map((r: unknown): AccessHistory => {
      if (!record(r) || !uuid(r.request_id) || typeof r.actor_name !== 'string' || typeof r.action !== 'string' ||
        typeof r.reason !== 'string' || typeof r.occurred_at !== 'string' || !Number.isFinite(Date.parse(r.occurred_at)) || !record(r.result))
        throw Error('Access history unavailable.');
      return { request_id: r.request_id, actor_name: r.actor_name, action: r.action, reason: r.reason, occurred_at: r.occurred_at, result: r.result };
    });
  }, signal);
}
