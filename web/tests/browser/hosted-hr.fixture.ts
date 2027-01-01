import type { Page } from '@playwright/test';
import { hostedAccessFixture } from './hosted-access.fixture';
import { hrEmployee } from '../hr-fixture';
import type { HrInput, HrRecord } from '../../packages/portal-data/src/employee-hr';

/** Uses only intercepted synthetic responses; the underlying fixture denies external I/O. */
export async function hostedHrFixture(page: Page) {
  const access = await hostedAccessFixture(page);
  const state = { access, employees: [structuredClone(hrEmployee)], onboarding: [] as HrRecord[],
    commands: [] as HrInput[], failRead: false, failSave: false };
  await page.route('https://admin-staging.dojipro.com/api/rpc', async route => {
    const call = route.request().postDataJSON() as { name: string; args: Record<string, unknown> };
    if (!call.name.startsWith('employee_hr_')) return route.fallback();
    const json = (value: unknown, status = 200) => route.fulfill({ json: value, status });
    if (!access.allowed) return json({}, 403);
    if (call.name === 'employee_hr_command_v1') {
      const input = call.args.p_input as HrInput;
      state.commands.push(input);
      if (state.failSave) return json({}, 503);
      const records = input.kind === 'employee' ? state.employees : state.onboarding;
      const previous = records.find(row => row.id === input.target);
      if ((previous?.revision ?? 0) !== input.expectedRevision) return json({}, 409);
      const after: HrRecord = { ...hrEmployee, ...previous, ...input.data, id: input.target,
        revision: input.expectedRevision + 1, updatedAt: '2027-01-01T14:00:00Z',
        ...(input.kind === 'onboarding' ? { recordId: previous?.recordId ?? 'HR-0001', ownerName: 'Synthetic manager' } : {}) };
      if (previous) records.splice(records.indexOf(previous), 1, after); else records.push(after);
      return json({ requestId: input.requestId, kind: input.kind, target: input.target, replayed: false, after });
    }
    if (state.failRead) return json({}, 503);
    const records = call.args.p_kind === 'employee' ? state.employees : state.onboarding;
    if (call.name === 'employee_hr_record_v1') return json({ record: records.find(row => row.id === call.args.p_id) ?? null });
    if (call.name === 'employee_hr_page_v1') return json({ items: records.filter(row =>
      (!call.args.p_search || `${row.name} ${row.email}`.toLowerCase().includes(String(call.args.p_search).toLowerCase())) &&
      (call.args.p_view !== 'reports' || row.managerId === call.args.p_manager) &&
      (!call.args.p_owner || row.ownerId === call.args.p_owner) &&
      (call.args.p_status === 'all' || row.status === call.args.p_status)), hasMore: false });
    access.unexpected.push(call.name); return route.abort();
  });
  return state;
}
