import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readModerationOverview, type ModerationOverview } from '../src/review/moderation-overview';
import { DevelopmentOverview } from '../src/review/DevelopmentOverview';
vi.mock('../src/review/moderation-overview', () => ({ readModerationOverview: vi.fn() }));
const empty = (): ModerationOverview => ({
  counts: {
    report: { total: 0, mine: 0, unassigned: 0 },
    appeal: { total: 0, mine: 0, unassigned: 0 },
    external_intake: { total: 0, mine: 0, unassigned: 0 },
  },
  ideas: null,
  urgent_count: 0,
  urgent: [],
  as_of: '2026-12-14T12:00:00Z',
});
const caches: QueryClient[] = [];
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unexpected network request');
    }),
  );
});
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function mount() {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  const state = {
    session: { realm: 'employee', subject: 'synthetic', epoch: '1' },
    operator: {
      user_id: 'synthetic',
      display_name: 'Synthetic moderator',
      capabilities: { moderation_read: true },
    },
  };
  const controller = {
    subscribe: () => () => {},
    getSnapshot: () => state,
  } as unknown as EmployeeSessionController;
  render(
    <QueryClientProvider client={cache}>
      <DevelopmentOverview controller={controller} />
    </QueryClientProvider>,
  );
}
it('uses one authorized summary and preserves unfiltered domain links', async () => {
  vi.mocked(readModerationOverview).mockResolvedValue(empty());
  mount();
  await screen.findByText('No unassigned reports or removal requests due soon.');
  expect(readModerationOverview).toHaveBeenCalledTimes(1);
  expect(readModerationOverview).toHaveBeenCalledWith(expect.anything(), expect.any(AbortSignal));
  expect(screen.getByRole('link', { name: 'Open my work' })).toHaveAttribute(
    'href',
    '#/moderation/my-work',
  );
  expect(within(screen.getByRole('region', { name: 'Reports' })).getByRole('link')).toHaveAttribute(
    'href',
    '#/moderation/reports',
  );
  expect(screen.getByRole('link', { name: 'View submitted Dojis' })).toHaveAttribute(
    'href',
    '#/moderation/submitted-dojis',
  );
  expect(screen.getByText(/Restricted safety work/)).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});
it('does not present a failed overview read as an empty queue', async () => {
  vi.mocked(readModerationOverview).mockRejectedValue(Error('Synthetic read failure'));
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('Work overview unavailable.');
  expect(
    screen.queryByText('No unassigned reports or removal requests due soon.'),
  ).not.toBeInTheDocument();
  expect(screen.getAllByText('Unavailable')).toHaveLength(4);
  expect(fetch).not.toHaveBeenCalled();
});
it('shows whole-queue counts and routes urgent removals to the removal record', async () => {
  const data = empty();
  data.counts.report = { total: 104, mine: 30, unassigned: 70 };
  data.counts.external_intake = { total: 8, mine: 2, unassigned: 6 };
  data.ideas = { total: 9, mine: 3 };
  data.urgent_count = 76;
  data.urgent = [
    {
      kind: 'external_intake',
      id: '10000000-0000-4000-8000-000000000001',
      due_at: '2026-12-14T10:00:00Z',
    },
  ];
  vi.mocked(readModerationOverview).mockResolvedValue(data);
  mount();
  expect(await screen.findByText('104')).toBeVisible();
  expect(screen.getByText('35')).toBeVisible();
  expect(screen.getByText('76 reports or removal requests need an owner.')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Open next review' })).toHaveAttribute(
    'href',
    '#/moderation/removal-requests/external_intake/' + data.urgent[0]!.id,
  );
});
