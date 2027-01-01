import { expect, type Page } from '@playwright/test';
import { releaseAsset } from './release-asset';
import { installOfflineRealtime } from './offline-realtime';
import { teamActor, teamFixture } from '../team-fixture';
import type { EmployeeGroup, AccessInput } from '../../packages/portal-data/src/employee-access';

/** Every request is intercepted; this fixture cannot contact Staging or a provider. */
export async function hostedAccessFixture(page: Page) {
  await installOfflineRealtime(page);
  const state = { allowed: true, failRead: false, failSave: false, employees: teamFixture().items, groups: [] as EmployeeGroup[],
    commands: [] as AccessInput[], unexpected: [] as string[], errors: [] as string[] };
  page.on('pageerror', error => state.errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    const json = (value: unknown, status = 200) => route.fulfill({ status, json: value });
    if (url.origin !== 'https://admin-staging.dojipro.com') {
      state.unexpected.push(url.origin); return route.abort();
    }
    if (url.pathname === '/api/session') return json({ signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43),
      operator: { user_id: teamActor, display_name: 'Synthetic manager', capabilities: { operator_manage: state.allowed } } });
    if (url.pathname === '/api/rpc') {
      const call = request.postDataJSON() as { name: string; args: Record<string, unknown> };
      if (call.name === 'get_admin_staff_event_channels_v1') return json([]);
      if (!state.allowed) return json({}, 403);
      if (call.name === 'get_admin_employee_directory_v1') return state.failRead ? json({}, 503) : json({ items: state.employees });
      if (call.name === 'employee_access_snapshot_v1') return state.failRead ? json({}, 503) : json({ items: state.employees, groups: state.groups });
      if (call.name === 'employee_access_directory_v2') {
        const ids = call.args.p_ids as string[] | null;
        const term = String(call.args.p_search ?? '').toLowerCase();
        return json({ items: state.employees.filter(item => ids ? ids.includes(item.user_id) :
          `${item.display_name} ${item.username}`.toLowerCase().includes(term)), hasMore: false });
      }
      if (call.name === 'employee_access_command_v1') {
        const input = call.args.p_input as AccessInput;
        state.commands.push(input);
        if (state.failSave) return json({}, 503);
        if (input.action === 'replace' || input.action === 'disable') {
          const employee = state.employees.find(item => item.user_id === input.target);
          expect(employee).toBeDefined();
          expect(input.reason).toBe('');
          expect(input.expectedVersion).toBe(employee!.last_changed_at);
          employee!.roles = [...input.roles];
          employee!.last_changed_at = '2026-12-17T04:00:00Z';
          return json({ ...input, replayed: false, after: { roles: input.roles } });
        }
        expect(['create-group', 'replace-members']).toContain(input.action);
        if (input.action !== 'create-group' && input.action !== 'replace-members') return json({}, 400);
        const group = { id: input.target, name: input.name, members: input.members, revision: (input.expectedRevision ?? 0) + 1 };
        state.groups = [...state.groups.filter(item => item.id !== group.id), group];
        return json({ ...input, replayed: false, after: group });
      }
      state.unexpected.push(call.name); return route.abort();
    }
    if (request.method() !== 'GET') { state.unexpected.push(url.pathname); return route.abort(); }
    const asset = await releaseAsset(url.pathname);
    if (!asset) throw Error('Exact Staging package is required');
    return route.fulfill(asset);
  });
  return state;
}
