import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { DevelopmentWorkspace } from '../src/review/DevelopmentWorkspace';
import { ideaArchiveFixture } from '../../../tests/idea-archive-fixture';

vi.mock('../src/connected/employee-realtime', () => ({ attachEmployeeRealtime: () => () => {} }));
const id = '99010000-0000-4000-8000-000000000010';
const caches: QueryClient[] = [];
beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
});
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
  window.location.hash = '';
});
function mount(path: string, permissions = true, fail = false, sessionMode: 'employee' | 'persona' = 'persona') {
  window.location.hash = '#' + path;
  const state = {
    phase: 'ready',
    session: { realm: 'employee', subject: id, epoch: '1' },
    operator: {
      user_id: id,
      display_name: 'Synthetic Employee',
      capabilities: Object.fromEntries(
        [
          'operator_manage',
          'moderation_read',
          'operations_read',
          'business_read',
          'legal_read',
        ].map((key) => [key, permissions]),
      ),
    },
  };
  const read = vi.fn(async (_capability, route, args, parse) => {
    if (fail) throw Error('Synthetic upstream failure');
    if (route === '/employee/directory') return parse({items:[{id,name:'Synthetic Employee',email:'synthetic@example.invalid',team:'Operations',title:'Reviewer',managerId:null,managerName:null}],hasMore:false});
    if (route === '/moderation/queue-v2')
      return parse({
        scope: 'moderation_queue_v2',
        queue: args.p_query.queue,
        kind: args.p_query.kind,
        items: [],
        next_cursor: null,
        authorized_queues: ['external_intake'],
      });
    if (route === '/portal/admin/editorial-page?kind=suggestions&limit=20&filter=all') {
      const fixture = ideaArchiveFixture(1);
      return parse({
        ...fixture,
        items: [{ ...fixture.items[0], title: 'Authorized staging record' }],
      });
    }
    if (route === '/portal/admin/operators')
      return parse({
        items: [
          {
            user_id: id,
            username: 'synthetic@example.invalid',
            display_name: 'Synthetic Employee',
            status: 'active',
            roles: ['super_admin'],
            last_changed_at: '2026-11-24T12:00:00Z',
          },
        ],
      });
    if (route === '/staff-workflow/inbox')
      return parse({
        scope: 'staff_inbox_v1',
        workspace: args.p_kind === 'workspace_business' ? 'business' : 'moderation',
        order: 'oldest_first',
        authorized_queues:
          args.p_kind === 'workspace_business'
            ? ['business_application']
            : ['suggestion', 'business_application'],
        next_cursor: null,
        items:
          args.p_kind === 'all' || args.p_kind === 'workspace_business'
            ? []
            : [
                {
                  id,
                  key: args.p_kind + ':' + id,
                  kind: args.p_kind,
                  subject: 'Authorized staging record',
                  at: '2026-11-24T12:00:00Z',
                  assigned_to: id,
                  work_state: 'ready',
                  due_at: null,
                  ownership_model: 'staff_workflow',
                },
              ],
      });
    throw Error('Unexpected test read: ' + route);
  });
  const command = vi.fn(() => {
    throw Error('No writes permitted in destination tests');
  });
  const controller = {
    employeeDirectoryEnabled: permissions,
    getSnapshot: () => state,
    subscribe: () => () => {},
    read,
    command,
  } as unknown as EmployeeSessionController;
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  render(
    <QueryClientProvider client={cache}>
      <DevelopmentWorkspace controller={controller} realtimeEnabled={false} sessionMode={sessionMode} />
    </QueryClientProvider>,
  );
  return { read, command };
}
it('shows standard removal requests and switches to the authorized restricted queue', async () => {
  const { read } = mount('/moderation/removal-requests');
  await waitFor(() =>
    expect(read).toHaveBeenCalledWith(
      'moderation_read',
      '/moderation/queue-v2',
      expect.objectContaining({
        p_query: expect.objectContaining({
          queue: 'moderation',
          kind: 'external_intake',
          size: 20,
        }),
      }),
      expect.any(Function),
      expect.any(AbortSignal),
    ),
  );
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Queue' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Restricted' }));
  await waitFor(() =>
    expect(read).toHaveBeenCalledWith(
      'moderation_read',
      '/moderation/queue-v2',
      expect.objectContaining({
        p_query: expect.objectContaining({ queue: 'restricted_safety', kind: 'external_intake' }),
      }),
      expect.any(Function),
      expect.any(AbortSignal),
    ),
  );
});
it.each([
  ['/employee', 'Your work identity'],
  ['/employee/profile', 'Personal information'],
  ['/employee/security', 'Authenticator'],
  ['/employee/settings', 'Appearance'],
  ['/administration', 'Access & groups'],
  ['/administration/access', 'Access & groups'],
  ['/hr', 'HR'],
  ['/hr/onboarding', 'Onboarding'],
  ['/hr/onboarding/new', 'New onboarding record'],
  ['/hr/my-work', 'My onboarding work'],
  ['/business', 'Work in view'],
])('restores the designed destination at %s without simulated writes', async (path, heading) => {
  const { command } = mount(path!);
  expect(await screen.findByRole('heading', { name: heading })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Not connected yet' })).not.toBeInTheDocument();
  expect(screen.queryByText('Avery Stone')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Existing portal' })).not.toBeInTheDocument();
  expect(command).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});
it('uses the employee-safe directory and connected reporting-line query', async () => {
  const { read } = mount('/employee/directory');
  expect(await screen.findByRole('link', { name: /Synthetic Employee/ })).toBeVisible();
  expect(read.mock.calls[0]?.[0]).toBe('employee_directory');
  fireEvent.click(screen.getByRole('button', { name: 'Reporting lines' }));
  expect(await screen.findByText('No manager assigned')).toBeVisible();
  await waitFor(()=>expect(read.mock.calls.some(call=>call[2]?.p_view==='reports')).toBe(true));
});
it('passes employee login context to Security without privileged reads', async () => {
  const { read, command } = mount('/employee/security', false, false, 'employee');
  expect(await screen.findByRole('alert')).toHaveTextContent('Signed in with your employee account.');
  expect(screen.queryByText(/impersonation/i)).not.toBeInTheDocument();
  expect(read).not.toHaveBeenCalled();
  expect(command).not.toHaveBeenCalled();
});
it('keeps denied directory access distinct from an empty list', async () => {
  const { read } = mount('/employee/directory', false);
  expect(await screen.findByText(/Employee directory is not available/)).toBeVisible();
  expect(read).not.toHaveBeenCalled();
  expect(screen.queryByText('No rows')).not.toBeInTheDocument();
});
it('routes appeal records to the authorized connected reader, not the generic placeholder', async () => {
  const { read, command } = mount('/moderation/my-work/appeal/' + id, true, true);
  expect(await screen.findByRole('alert')).toHaveTextContent('Appeal unavailable.');
  await waitFor(() => expect(read).toHaveBeenCalled());
  expect(read.mock.calls[0]?.[1]).toBe('/portal/admin/appeal-case?id=' + id);
  expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute(
    'href',
    '#/moderation/my-work',
  );
  expect(command).not.toHaveBeenCalled();
});
it('does not read appeal data without moderation permission', async () => {
  const { read } = mount('/moderation/my-work/appeal/' + id, false);
  expect(await screen.findByRole('alert')).toHaveTextContent('Appeal access is unavailable.');
  expect(read).not.toHaveBeenCalled();
});
it('rejects a malformed appeal identifier before reading', async () => {
  const { read } = mount('/moderation/my-work/appeal/not-an-id');
  expect(await screen.findByRole('alert')).toHaveTextContent('Appeal unavailable.');
  expect(read).not.toHaveBeenCalled();
});
it('does not mask a failed employee read with sample data', async () => {
  mount('/employee/directory', true, true);
  expect(await screen.findByRole('alert')).toHaveTextContent('Employee directory could not be loaded');
  expect(screen.queryByRole('link', { name: 'Synthetic Employee' })).not.toBeInTheDocument();
});
it.each([
  ['/moderation/submitted-dojis', 'suggestion'],
  ['/business/work', 'business_application'],
])('reads %s through its existing Staging contract', async (path, kind) => {
  const { read } = mount(path!);
  await waitFor(() => expect(read).toHaveBeenCalled());
  if (kind === 'suggestion')
    expect(read.mock.calls[0]?.[1]).toBe(
      '/portal/admin/editorial-page?kind=suggestions&limit=20&filter=all',
    );
  else expect(read.mock.calls[0]?.[2]).toMatchObject({ p_kind: kind, p_limit: 20 });
  expect(await screen.findByRole('gridcell', { name: 'Authorized staging record' })).toBeVisible();
  expect(screen.queryByText('DJ-238')).not.toBeInTheDocument();
});
