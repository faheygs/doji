import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPortalQueryClient } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { DevelopmentReports } from '../src/review/DevelopmentReports';

const owner = '99010000-0000-4000-8000-000000000010';
const row = {
  id: '99010000-0000-4000-8000-000000000011',
  reference: 'RPT-0042',
  key: 'report:99010000-0000-4000-8000-000000000011',
  subject: 'Synthetic report',
  kind: 'report',
  at: '2026-11-23T19:00:00Z',
  assigned_to: owner,
  work_state: 'ready',
  due_at: null,
  ownership_model: 'existing_report',
};
const response = (items = [row], next_cursor: unknown = null) => ({
  scope: 'staff_inbox_v1',
  order: 'oldest_first',
  authorized_queues: ['report'],
  items,
  next_cursor,
});
const caches: QueryClient[] = [];
beforeEach(() =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  ),
);
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function deferred() {
  let resolve!: (value: unknown) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function mount(tasks: ReturnType<typeof deferred>[]) {
  const cache = createPortalQueryClient();
  caches.push(cache);
  const read = vi.fn(async (_permission, _path, _body, parse, signal) => {
    signal.throwIfAborted();
    const task = tasks.shift();
    if (!task) throw Error('Unexpected read');
    return parse(await task.promise);
  });
  const controller = {
    read,
    getSnapshot: () => ({
      session: { realm: 'employee', subject: owner, epoch: 'test' },
      operator: { user_id: owner, capabilities: { moderation_read: true } },
    }),
  } as unknown as EmployeeSessionController;
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter>
        <DevelopmentReports controller={controller} mine={false} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { cache, read };
}

it('waits for a confirmed empty response and retries a failed read without claiming no work', async () => {
  const first = deferred();
  const retry = deferred();
  const { read } = mount([first, retry]);
  expect(screen.queryByText('No open reports')).not.toBeInTheDocument();
  await act(async () => first.reject(Error('Synthetic failure')));
  expect(await screen.findByRole('alert')).toHaveTextContent('Reports unavailable.');
  expect(screen.queryByText('No open reports')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  await act(async () => retry.resolve(response([])));
  expect(await screen.findByText('No open reports')).toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

it('retains rows during invalidation, and uses the same bounded query instead of a second cache', async () => {
  const first = deferred();
  const refresh = deferred();
  const { cache, read } = mount([first, refresh]);
  await act(async () => first.resolve(response()));
  expect(await screen.findByRole('link', { name: 'RPT-0042' })).toBeVisible();
  await act(async () => {
    void cache.invalidateQueries();
  });
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('link', { name: 'RPT-0042' })).toBeVisible();
  expect(await screen.findByRole('progressbar')).toBeInTheDocument();
  await act(async () => refresh.resolve(response()));
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  expect(cache.getQueryCache().getAll()).toHaveLength(1);
  expect(read.mock.calls.every((call) => call[2].p_limit === 20)).toBe(true);
});

it('does not show another filter’s rows while loading, and reuses a fresh cached result on return', async () => {
  const first = deferred();
  const filtered = deferred();
  const { read } = mount([first, filtered]);
  await act(async () => first.resolve(response()));
  await screen.findByRole('link', { name: 'RPT-0042' });
  fireEvent.click(screen.getByRole('button', { name: 'Unassigned' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole('link', { name: 'RPT-0042' })).not.toBeInTheDocument();
  expect(screen.queryByText('No matching records')).not.toBeInTheDocument();
  await act(async () => filtered.resolve(response([])));
  expect(await screen.findByText('No matching records')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByRole('link', { name: 'RPT-0042' })).toBeVisible();
  expect(read).toHaveBeenCalledTimes(2);
});

it('keeps the next cursor while loading page two and reuses cached page one', async () => {
  const first = deferred();
  const second = deferred();
  const { read } = mount([first, second]);
  const items = Array.from({ length: 20 }, (_, index) => {
    const id = `99010000-0000-4000-8000-${String(index + 100).padStart(12, '0')}`;
    return { ...row, id, key: `report:${id}` };
  });
  const cursor = { at: row.at, key: items[19]!.key };
  await act(async () => first.resolve(response(items, cursor)));
  const next = await screen.findByRole('button', { name: 'Go to next page' });
  await waitFor(() => expect(next).toBeEnabled());
  fireEvent.click(next);
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(read.mock.calls[1]?.[2]).toMatchObject({
    p_after_at: cursor.at,
    p_after_key: cursor.key,
    p_limit: 20,
  });
  expect(screen.queryByText('No open reports')).not.toBeInTheDocument();
  await act(async () => second.resolve(response([{ ...row, reference: 'RPT-0062' }])));
  expect(await screen.findByRole('link', { name: 'RPT-0062' })).toBeVisible();
  expect(screen.getByText('21–21 of 21')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Go to previous page' }));
  await waitFor(() => expect(screen.getByText('1–20 of more than 20')).toBeVisible());
  expect(read).toHaveBeenCalledTimes(2);
});

it('fences a late response after switching filters', async () => {
  const first = deferred();
  const filtered = deferred();
  const { read } = mount([first, filtered]);
  fireEvent.click(screen.getByRole('button', { name: 'Unassigned' }));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(read.mock.calls[0]?.[4].aborted).toBe(true);
  await act(async () => filtered.resolve(response([])));
  await screen.findByText('No matching records');
  await act(async () => first.resolve(response()));
  expect(screen.queryByRole('link', { name: 'RPT-0042' })).not.toBeInTheDocument();
  expect(screen.getByText('No matching records')).toBeVisible();
});
