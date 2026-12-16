import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import {
  appealFixture,
  appealOwner,
  appealId,
  moderatorId,
} from '../../../tests/moderation-fixture';
import { DevelopmentAppeal } from '../src/review/DevelopmentAppeal';
vi.mock('../src/review/moderation-assignment-history', () => ({
  assignmentHistoryClient: () => async () => ({ items: [], next: null }),
}));

const caches: QueryClient[] = [];
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function mount(status = 'upheld', restricted = false, legal = true) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  const fixture = appealFixture();
  const media = {
    slot: 'photo',
    kind: 'image',
    availability: 'available',
    bucket: 'post-media',
    path: 'synthetic/photo.jpg',
  };
  const raw = {
    ...fixture,
    reference: 'APL-0001',
    appeal: {
      ...fixture.appeal,
      status,
      review_reason: 'Distinct appeal review reason.',
      reviewed_at: '2026-10-09T12:00:00Z',
      reviewed_by: { display_name: 'Appeal reviewer' },
    },
    original_decision: {
      ...fixture.original_decision,
      decided_at: '2026-10-08T10:00:00Z',
      decided_by: { display_name: 'Original reviewer' },
    },
    report_case: {
      ...fixture.report_case,
      reference: 'RPT-0001',
      reporter_statement_contract: 1,
      reporter_statement: 'Original complaint preserved.',
      reported_user: { id: moderatorId, display_name: 'Synthetic appellant' },
      triage_state: {
        ...fixture.report_case.triage_state,
        queue: restricted ? 'restricted_safety' : 'moderation',
      },
      media_manifest: {
        source: 'report_intake',
        historical_snapshot: true,
        captured_at: '2026-10-08T09:00:00Z',
        original_available: false,
        items: [media],
      },
      workflow_history: [],
      evidence_access: { view_count: 0 },
    },
    original_evidence: {
      ...fixture.original_evidence,
      media_manifest: { source: 'original_decision_reference', items: [media] },
    },
  };
  let fail = false;
  const read = vi.fn(
    async (cap: string, path: string, args: unknown, parse: (value: unknown) => unknown) => {
      void cap;
      void args;
      if (fail) throw Error('Read failed');
      return parse(
        path === '/staff-workflow/ownership'
          ? { ...appealOwner(), actionable: status === 'pending' }
          : raw,
      );
    },
  );
  const state = {
    session: { realm: 'employee', subject: moderatorId, epoch: 'one' },
    cache,
    operator: { user_id: moderatorId, capabilities: { moderation_read: true, legal_read: legal } },
  };
  const readEvidence = vi.fn(async () => ({
    url: 'https://synthetic.invalid/photo.jpg',
    expiresAt: Date.now() + 270000,
  }));
  const controller = {
    getSnapshot: () => state,
    subscribe: () => () => {},
    read,
    readEvidence,
  } as unknown as EmployeeSessionController;
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter
        initialEntries={[
          '/moderation/reports/appeal/' + appealId + '?type=appeal&status=completed',
        ]}
      >
        <DevelopmentAppeal
          controller={controller}
          id={appealId}
          back="/moderation/reports?type=appeal&status=completed"
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return {
    read,
    readEvidence,
    cache,
    fail: () => {
      fail = true;
    },
  };
}
it('separates original and appeal reasons, attribution and retained evidence without duplicate photos', async () => {
  const { readEvidence } = mount();
  const photo = await screen.findByRole('img', { name: 'Reported photo' });
  const original = screen.getByRole('region', { name: 'Decision being appealed' });
  expect(within(original).getByText('Original synthetic rationale')).toBeVisible();
  expect(within(original).getByText('Original reviewer')).toBeVisible();
  const outcome = screen.getByRole('region', { name: 'Appeal outcome' });
  expect(within(outcome).getByText('Distinct appeal review reason.')).toBeVisible();
  expect(within(outcome).getByText('Appeal reviewer')).toBeVisible();
  expect(within(outcome).getByText('Decision upheld')).toBeVisible();
  expect(screen.getByText('Deleted · review copy retained')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Activity' }));
  expect(await screen.findByText('Appeal submitted')).toBeVisible();
  expect(screen.getByRole('img', { name: 'Reported photo' })).toBe(photo);
  fireEvent.click(screen.getByRole('button', { name: 'Original complaint' }));
  expect(await screen.findByText('Original complaint preserved.')).toBeVisible();
  expect(readEvidence).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Actions' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'RPT-0001' })).toHaveAttribute(
    'href',
    expect.stringContaining('type=appeal&status=completed&appeal='),
  );
  expect(fetch).not.toHaveBeenCalled();
});
it('does not treat account-deletion closure as an appeal decision', async () => {
  mount('closed_account_deleted');
  const outcome = await screen.findByRole('region', { name: 'Appeal outcome' });
  expect(within(outcome).getByText(/not an upheld or overturned decision/)).toBeVisible();
  expect(within(outcome).queryByText('Appeal reviewer')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Actions' })).not.toBeInTheDocument();
});
it('keeps loaded evidence mounted during a failed refresh and pauses actions', async () => {
  const { cache, fail, readEvidence } = mount('pending');
  const photo = await screen.findByRole('img', { name: 'Reported photo' });
  fail();
  await act(async () => {
    await cache.invalidateQueries();
  });
  expect(await screen.findByText(/Shown details may be outdated/)).toBeVisible();
  expect(screen.getByRole('img', { name: 'Reported photo' })).toBe(photo);
  expect(readEvidence).toHaveBeenCalledTimes(1);
});
it('requires an explicit open for restricted media', async () => {
  const { readEvidence } = mount('pending', true);
  await screen.findByRole('heading', { name: 'Appeal details' });
  expect(readEvidence).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Open photo' }));
  await screen.findByRole('img', { name: 'Reported photo' });
  expect(readEvidence).toHaveBeenCalledTimes(1);
});
it('rejects a restricted appeal without legal-read access before ownership or media reads', async () => {
  const { read, readEvidence } = mount('pending', true, false);
  expect(await screen.findByRole('alert')).toHaveTextContent('Appeal unavailable.');
  await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
  expect(readEvidence).not.toHaveBeenCalled();
});
