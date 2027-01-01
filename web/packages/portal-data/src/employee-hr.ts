import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';
import type { EmployeeSessionController } from './employee-session';
import type { createBusinessOwnership } from './business-claim';

export type HrKind = 'employee' | 'onboarding';
export type HrStatus = 'preparing' | 'ready' | 'cancelled';
export type WorkDetails = { team: string; title: string; managerId: string | null };
export type OnboardingDetails = WorkDetails & {
  name: string; email: string; ownerId: string; startDate: string | null; timezone: string; status: HrStatus;
};
export type HrRecord = WorkDetails & {
  id: string; name: string; email: string; status: string; managerName: string | null;
  revision: number; updatedAt: string | null; recordId?: string; ownerId?: string; ownerName?: string;
  startDate?: string | null; timezone?: string;
};
export type HrDraft = { kind: 'employee'; target: string; expectedRevision: number; data: WorkDetails } |
  { kind: 'onboarding'; target: string; expectedRevision: number; data: OnboardingDetails };
export type HrInput = HrDraft & { requestId: string };
const text = (v: unknown, limit: number): v is string => typeof v === 'string' && v.length <= limit;
const nullableId = (v: unknown) => v === null || uuid(v);
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
export function validHrDraft(input: HrDraft): boolean {
  const d = input.data;
  if (!uuid(input.target) || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0 ||
    !text(d.team, 80) || !text(d.title, 120) || !nullableId(d.managerId)) return false;
  if (input.kind === 'employee') return d.managerId !== input.target && Object.keys(d).sort().join() === 'managerId,team,title';
  if (input.kind !== 'onboarding') return false;
  const h = input.data;
  if (!text(h.name, 120) || !h.name.trim() || !text(h.email, 254) ||
    (h.email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(h.email)) || !uuid(h.ownerId) ||
    !(h.startDate === null || date(h.startDate)) || !['preparing', 'ready', 'cancelled'].includes(h.status) ||
    Object.keys(h).sort().join() !== 'email,managerId,name,ownerId,startDate,status,team,timezone,title') return false;
  try { new Intl.DateTimeFormat('en', { timeZone: h.timezone }).format(); } catch { return false; }
  return h.status !== 'ready' || !!(h.email && h.team.trim() && h.title.trim() && h.managerId && h.startDate);
}
export function hrRecord(value: unknown, kind: HrKind): HrRecord {
  if (!record(value) || !uuid(value.id) || !text(value.name, 120) || !value.name.trim() ||
    !text(value.email, 254) || !text(value.team, 80) || !text(value.title, 120) || !nullableId(value.managerId) ||
    !(value.managerName === null || text(value.managerName, 120)) || !Number.isSafeInteger(value.revision) || Number(value.revision) < 0 ||
    !(value.updatedAt === null || (typeof value.updatedAt === 'string' && Number.isFinite(Date.parse(value.updatedAt)))) ||
    !(kind === 'employee' ? ['active','pending','disabled'] : ['preparing','ready','cancelled']).includes(String(value.status)))
    throw Error('HR record could not be verified.');
  const common: HrRecord = { id: value.id, name: value.name, email: value.email, team: value.team, title: value.title,
    managerId: value.managerId as string | null, managerName: value.managerName as string | null,
    revision: Number(value.revision), updatedAt: value.updatedAt as string | null, status: String(value.status) };
  if (kind === 'employee') return common;
  if (typeof value.recordId !== 'string' || !/^HR-\d{4,}$/.test(value.recordId) || !uuid(value.ownerId) ||
    !text(value.ownerName,120) || !(value.startDate === null || date(value.startDate)) || !text(value.timezone,100) || value.revision === 0)
    throw Error('Onboarding record could not be verified.');
  return { ...common, recordId: value.recordId, ownerId: value.ownerId, ownerName: value.ownerName,
    startDate: value.startDate as string | null, timezone: value.timezone };
}
export type HrPageOptions = { kind: HrKind; search?: string; after?: string | null; view?: 'all' | 'reports';
  manager?: string | null; status?: 'all' | HrStatus; owner?: string | null };
export function readHrPage(controller: EmployeeSessionController, options: HrPageOptions, signal: AbortSignal) {
  return controller.read('operator_manage', '/hr/page', { p_kind: options.kind, p_search: options.search ?? '',
    p_after: options.after ?? null, p_view: options.view ?? 'all', p_manager: options.manager ?? null,
    p_status: options.status ?? 'all', p_owner: options.owner ?? null }, value => {
    if (!record(value) || !Array.isArray(value.items) || value.items.length > 50 || typeof value.hasMore !== 'boolean')
      throw Error('HR records could not be verified.');
    const items = value.items.map(item => hrRecord(item, options.kind));
    if (new Set(items.map(item => item.id)).size !== items.length || (value.hasMore && items.length !== 50))
      throw Error('HR page could not be verified.');
    return { items, hasMore: value.hasMore };
  }, signal);
}
export function readHrRecord(controller: EmployeeSessionController, kind: HrKind, id: string, signal: AbortSignal) {
  return controller.read('operator_manage', '/hr/record', { p_kind: kind, p_id: id }, value => {
    if (!record(value) || !Object.hasOwn(value, 'record')) throw Error('HR record could not be verified.');
    if (value.record === null) return null;
    const result = hrRecord(value.record,kind);
    if (result.id !== id) throw Error('HR record could not be verified.');
    return result;
  }, signal);
}
export function createHrCommand(options: Parameters<typeof createBusinessOwnership>[0]) {
  return async (value: HrInput, signal: AbortSignal) => {
    const input = structuredClone(value);
    if (!validHrDraft(input) || !uuid(input.requestId)) throw Error('Check the HR details.');
    const captured = options.state();
    const current = () => {
      signal.throwIfAborted();
      const now = options.state();
      if (!captured.session || now.session !== captured.session || now.phase !== 'ready' || !now.operator?.capabilities.operator_manage)
        throw Error('HR administration permission required.');
      options.transport.assertSessionFresh();
    };
    current();
    const result = await options.transport.request('/hr/command', { method: 'POST', body: { p_input: input } })
      .catch(async (error: unknown) => {
        if (record(error) && error.status === 403 && options.state().session === captured.session) await options.restore();
        throw error;
      });
    current();
    if (!record(result) || result.requestId !== input.requestId || result.target !== input.target ||
      result.kind !== input.kind || typeof result.replayed !== 'boolean' || hrRecord(result.after,input.kind).id !== input.target)
      throw Error('Save could not be confirmed.');
    options.touch();
    return { recorded: true as const };
  };
}
