import { createEmployeeSession } from '../packages/portal-data/src/employee-session';
import type { HrInput, HrRecord } from '../packages/portal-data/src/employee-hr';
import { teamActor, teamKey, teamFixture } from './team-fixture';

export const hrEmployee: HrRecord = { id: teamActor, name: 'Synthetic employee', email: 'employee@example.test',
  status: 'active', team: 'Operations', title: 'Reviewer', managerId: null, managerName: null, revision: 1, updatedAt: '2027-01-01T12:00:00Z' };
export const hrInput: Extract<HrInput, {kind: 'employee'}> = { kind: 'employee', target: teamActor, expectedRevision: 1, requestId: teamKey,
  data: { team: 'Support', title: 'Reviewer', managerId: null } };
export async function hrFixture() {
  const state = { row: structuredClone(hrEmployee), writes: [] as HrInput[], readFailure: false, writeStatus: 0, receiptInvalid: false, permitted: true };
  const controller = createEmployeeSession({ independentEmployeeIdentity: true, employeeAccessEnabled: true, employeeHrEnabled: true }, {
    origin: 'https://admin-staging.dojipro.com', upstream: async (url, init) => {
      if (url.endsWith('/api/session')) return Response.json({ signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43),
        operator: { user_id: teamActor, display_name: 'Synthetic employee', capabilities: { operator_manage: state.permitted } } });
      if (url.endsWith('/auth/logout')) return Response.json({ signedOut: true });
      const body = JSON.parse(String(init?.body)) as { name: string; args: { p_input: HrInput } };
      if (body.name === 'employee_hr_command_v1') {
        state.writes.push(body.args.p_input);
        if (state.writeStatus) return Response.json({ error: 'Synthetic rejected command' }, { status: state.writeStatus });
        const input = body.args.p_input;
        if (state.receiptInvalid) return Response.json({ requestId: 'wrong' });
        state.row = { ...state.row, ...input.data, revision: state.row.revision + 1 };
        return Response.json({ requestId: input.requestId, target: input.target, kind: input.kind, replayed: false, after: state.row });
      }
      if (state.readFailure) return Response.json({ error: 'Synthetic read failure' }, { status: 503 });
      if (body.name === 'employee_hr_record_v1') return Response.json({ record: state.row });
      if (body.name === 'employee_hr_page_v1') return Response.json({ items: [state.row], hasMore: false });
      if (body.name === 'employee_access_employees_v1') return Response.json({ ...teamFixture(), hasMore: false });
      throw Error(`Unmocked HR request: ${body.name}`);
    },
  });
  await controller.restore();
  controller.getSnapshot().cache!.setDefaultOptions({ queries: { retry: false } });
  return { controller, state };
}
