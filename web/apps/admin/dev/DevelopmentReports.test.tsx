import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { DevelopmentReports } from '../src/review/DevelopmentReports';

const owner = '99010000-0000-4000-8000-000000000010';
const id = '99010000-0000-4000-8000-000000000011';
const row = {
  id,
  reference: 'RPT-0042',
  key: 'report:' + id,
  subject: 'Content report',
  kind: 'report',
  at: '2026-11-23T19:00:00Z',
  assigned_to: owner,
  work_state: 'ready',
  due_at: null,
  ownership_model: 'existing_report',
};
const caches: QueryClient[] = [];
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function mount(
  mine: boolean,
  fail = false,
  workspace: 'moderation' | 'business' = 'moderation',
  wrongScope = false,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  const read = vi.fn(async (_permission, path, args, parse) => {
    if (fail) throw Error('Unavailable upstream');
    const personal = path === '/staff-workflow/personal';
    return parse({
      scope: personal ? 'personal_work_v1' : 'staff_inbox_v1',
      workspace,
      filter: args.p_state,
      order: 'oldest_first',
      authorized_queues: [
        workspace === 'business' || wrongScope ? 'business_application' : 'report',
      ],
      next_cursor: null,
      items: [
        {
          ...row,
          ...(workspace === 'business' || wrongScope
            ? {
                kind: 'business_application',
                key: 'business_application:' + id,
                reference: 'BIZ-0042',
                ownership_model: 'staff_workflow',
              }
            : {}),
          work_state:
            args.p_state === 'completed'
              ? 'closed'
              : args.p_state === 'waiting'
                ? 'waiting'
                : 'ready',
          assigned_to: args.p_filter === 'unassigned' ? null : owner,
        },
      ],
    });
  });
  const controller = {
    historyReadsEnabled: true,
    read,
    getSnapshot: () => ({
      session: { realm: 'employee', subject: owner, epoch: '1' },
      operator: { user_id: owner, capabilities: { moderation_read: true, business_read: true } },
    }),
  } as unknown as EmployeeSessionController;
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter>
        <DevelopmentReports controller={controller} mine={mine} workspace={workspace} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return read;
}
it('loads all personal work at 20 rows and filters completed records on the server', async () => {
  const read = mount(true);
  expect(await screen.findByRole('link', { name: 'RPT-0042' })).toHaveAttribute(
    'href',
    '/moderation/my-work/' + id,
  );
  expect(read.mock.calls[0]?.[2]).toMatchObject({
    p_kind: 'workspace_moderation',
    p_state: 'all',
    p_limit: 20,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
  await waitFor(() =>
    expect(read.mock.calls.at(-1)?.[2]).toMatchObject({
      p_state: 'completed',
      p_after_at: null,
      p_after_key: null,
    }),
  );
  expect(await screen.findByRole('gridcell', { name: 'Completed' })).toBeVisible();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});
it('applies report presets before pagination instead of filtering just the loaded page', async () => {
  const read = mount(false);
  expect(await screen.findByRole('link', { name: 'RPT-0042' })).toHaveAttribute(
    'href',
    '/moderation/reports/' + id,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Information needed' }));
  await waitFor(() =>
    expect(read.mock.calls.at(-1)?.[2]).toMatchObject({
      p_kind: 'report',
      p_state: 'waiting',
      p_filter: 'all',
      p_limit: 20,
    }),
  );
});
it('does not label a failed read as an empty table', async () => {
  mount(true, true);
  expect(await screen.findByRole('alert')).toHaveTextContent('Your work is unavailable.');
  expect(screen.getByRole('grid')).toBeInTheDocument();
  expect(screen.queryByText('No work assigned to you')).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});
it('keeps business assignments and record links in the Business workspace', async () => {
  const read = mount(true, false, 'business');
  expect(await screen.findByRole('link', { name: 'BIZ-0042' })).toHaveAttribute(
    'href',
    '/business/my-work/business_application/' + id,
  );
  expect(read.mock.calls[0]?.[2]).toMatchObject({ p_kind: 'workspace_business', p_limit: 20 });
  expect(screen.getByText('Your business assignments.')).toBeVisible();
});
it('rejects a cross-workspace result rather than displaying or filtering a partial page', async () => {
  mount(true, false, 'moderation', true);
  expect(await screen.findByRole('alert')).toHaveTextContent('Your work is unavailable.');
  expect(screen.queryByRole('link', { name: 'BIZ-0042' })).not.toBeInTheDocument();
});
