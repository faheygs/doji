import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { DevelopmentSafetyQueue } from '../src/review/DevelopmentSafetyQueue';
import { ReportRecordLayout } from '../src/workspace/ReportRecordLayout';

const actor = '10000000-0000-4000-8000-000000000001';
const caches: QueryClient[] = [];
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function ReturnRecord() {
  const location = useLocation();
  return (
    <ReportRecordLayout
      casePanel
      persistentReview
      title="Record"
      description="Record"
      reference="RPT-test"
      back={'/moderation/reports' + location.search}
      tab={0}
      setTab={() => {}}
      action={null}
      panels={[<div key="content">Record content</div>]}
    />
  );
}
function mount(path = '/moderation/reports', legal = true, wrongKind = false, fail = false) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  const state = {
    session: { realm: 'employee', subject: actor, epoch: 'one' },
    operator: { user_id: actor, capabilities: { moderation_read: true, legal_read: legal } },
  };
  const read = vi.fn(async (_cap, _path, args, parse) => {
    if (fail) throw Error('Read failed');
    args = args.p_query;
    const kind = wrongKind ? 'external_intake' : args.kind;
    const base = args.cursor ? 20 : 0;
    const items = Array.from({ length: args.size }, (_, index) => {
      const number = base + index + 1,
        id = '20000000-0000-4000-8000-' + String(number).padStart(12, '0');
      return {
        id,
        key: `${kind}:${id}`,
        kind,
        reference: `${kind === 'appeal' ? 'APL' : wrongKind ? 'SAFE' : 'RPT'}-${String(number).padStart(4, '0')}`,
        subject: 'Synthetic case',
        at: '2026-12-14T10:00:00Z',
        assigned_to: args.owner === 'unassigned' ? null : actor,
        owner_name: args.owner === 'unassigned' ? 'Unassigned' : 'Synthetic reviewer',
        closed: args.state === 'completed',
        priority: 'normal',
        status:
          args.state === 'completed'
            ? 'completed'
            : args.state === 'information_needed'
              ? 'information_needed'
              : 'pending',
        origin: wrongKind ? 'external' : 'in_app',
        due_at: null,
        ownership_model:
          kind === 'report' ? 'existing_report' : wrongKind ? 'existing_intake' : 'staff_workflow',
      };
    });
    return parse({
      scope: 'moderation_queue_v2',
      kind: args.kind,
      queue: args.queue,
      items,
      next_cursor: base ? null : { value: items.at(-1)!.at, id: items.at(-1)!.id },
    });
  });
  const controller = {
    getSnapshot: () => state,
    subscribe: () => () => {},
    read,
  } as unknown as EmployeeSessionController;
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/moderation/reports"
            element={<DevelopmentSafetyQueue controller={controller} />}
          />
          <Route path="/moderation/reports/:id" element={<ReturnRecord />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return read;
}
it('requests completed appeals and unassigned scope before pagination', async () => {
  const read = mount(
    '/moderation/reports?type=appeal&status=completed&queue=restricted&owner=unassigned',
  );
  expect(await screen.findByRole('link', { name: 'APL-0001' })).toHaveAttribute(
    'href',
    expect.stringContaining('/moderation/reports/appeal/'),
  );
  expect(read.mock.calls[0]?.[2]).toMatchObject({
    p_query: {
      kind: 'appeal',
      state: 'completed',
      queue: 'restricted_safety',
      owner: 'unassigned',
      size: 20,
    },
  });
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Information needed' })).not.toBeInTheDocument();
});
it('preserves page, page size and filters when opening a record and returning', async () => {
  const read = mount('/moderation/reports?status=completed&owner=mine');
  await screen.findByRole('link', { name: 'RPT-0001' });
  fireEvent.click(screen.getByRole('button', { name: /next page/i }));
  fireEvent.click(await screen.findByRole('link', { name: 'RPT-0021' }));
  await screen.findByText('Record content');
  fireEvent.click(screen.getByRole('link', { name: 'Back' }));
  expect(await screen.findByRole('link', { name: 'RPT-0021' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Completed' })).toHaveAttribute('aria-pressed', 'true');
  expect(read.mock.calls.at(-1)?.[2]).toMatchObject({
    p_query: {
      state: 'completed',
      owner: 'mine',
      size: 20,
      cursor: { id: expect.stringContaining('000000000020') },
    },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  await waitFor(() =>
    expect(read.mock.calls.at(-1)?.[2]).toMatchObject({ p_query: { state: 'open', cursor: null } }),
  );
});
it('denies restricted reads before transport for an ordinary reviewer', async () => {
  const read = mount('/moderation/reports?queue=restricted', false);
  expect(await screen.findByRole('status')).toHaveTextContent('permission');
  expect(read).not.toHaveBeenCalled();
});
it('rejects cross-domain rows instead of dropping them after pagination', async () => {
  mount('/moderation/reports', true, true);
  expect(await screen.findByRole('alert')).toHaveTextContent('queue is unavailable');
  expect(screen.queryByRole('link', { name: 'SAFE-0001' })).not.toBeInTheDocument();
});
it('keeps a read failure distinct from no records', async () => {
  mount('/moderation/reports', true, false, true);
  expect(await screen.findByRole('alert')).toHaveTextContent('queue is unavailable');
  expect(screen.queryByText('No open reports')).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});
it('uses server sorting and clears the column filter when a quick status is selected', async () => {
  const read = mount(
    '/moderation/reports?field=reference&operator=contains&value=RPT&sort=reference&direction=desc',
  );
  await screen.findByRole('link', { name: 'RPT-0001' });
  expect(read.mock.calls[0]?.[2]).toMatchObject({
    p_query: {
      sort: 'reference',
      direction: 'desc',
      filter: { field: 'reference', operator: 'contains', value: 'RPT' },
    },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Information needed' }));
  await waitFor(() =>
    expect(read.mock.calls.at(-1)?.[2]).toMatchObject({
      p_query: { state: 'information_needed', cursor: null, filter: null },
    }),
  );
  expect(screen.getByRole('columnheader', { name: /Record ID/ })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  fireEvent.click(screen.getByRole('columnheader', { name: /Record ID/ }));
  await waitFor(() =>
    expect(read.mock.calls.at(-1)?.[2]).toMatchObject({
      p_query: { sort: 'at', direction: 'asc' },
    }),
  );
});
