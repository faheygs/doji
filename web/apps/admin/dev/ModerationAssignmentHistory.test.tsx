import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { ModerationAssignmentHistory } from '../src/review/ModerationAssignmentHistory';
import { assignmentHistoryClient } from '../src/review/moderation-assignment-history';
vi.mock('../src/review/moderation-assignment-history', () => ({ assignmentHistoryClient: vi.fn() }));
const caches: QueryClient[] = [];
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
function mount() {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unexpected network');
    }),
  );
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  const state = { session: { realm: 'employee', subject: 'synthetic', epoch: 'one' }, cache };
  const controller = { getSnapshot: () => state } as unknown as EmployeeSessionController;
  render(
    <QueryClientProvider client={cache}>
      <ModerationAssignmentHistory
        controller={controller}
        kind="suggestion"
        id="10000000-0000-4000-8000-000000000001"
      />
    </QueryClientProvider>,
  );
}
it('renders who, when and the reassignment reason with earlier-page loading', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce({
      items: [
        {
          revision: 2,
          action: 'reassigned',
          owner_name: 'Synthetic second owner',
          actor_name: 'Synthetic actor',
          occurred_at: '2026-12-14T10:00:00Z',
          reason: 'Synthetic documented handoff.',
        },
      ],
      next: 2,
    })
    .mockResolvedValueOnce({
      items: [
        {
          revision: 1,
          action: 'assigned',
          owner_name: 'Synthetic first owner',
          actor_name: 'Synthetic actor',
          occurred_at: '2026-12-14T09:00:00Z',
          reason: null,
        },
      ],
      next: null,
    });
  vi.mocked(assignmentHistoryClient).mockReturnValue(read);
  mount();
  expect(await screen.findByText('Reassigned to Synthetic second owner')).toBeVisible();
  expect(screen.getByText('Synthetic documented handoff.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Earlier assignments' }));
  expect(await screen.findByText('Assigned to Synthetic first owner')).toBeVisible();
  expect(read.mock.calls[1]?.[2]).toBe(2);
  expect(fetch).not.toHaveBeenCalled();
});
it('does not call failed history empty and allows an explicit retry', async () => {
  const read = vi
    .fn()
    .mockRejectedValueOnce(Error('Unavailable'))
    .mockResolvedValueOnce({ items: [], next: null });
  vi.mocked(assignmentHistoryClient).mockReturnValue(read);
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
  expect(screen.queryByText('No assignment changes recorded.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('No assignment changes recorded.')).toBeVisible();
});
