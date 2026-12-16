import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { safetyRecord } from '@doji/portal-data/safety-record';
import { reportRecord } from '@doji/portal-data/moderation-record';
import { safetyFixture, safetyId } from '../../../tests/safety-fixture';
import { reportFixture, reportId } from '../../../tests/moderation-fixture';
import { DevelopmentRemovalReview } from '../src/review/DevelopmentRemovalReview';
import { ReportRecordLayout } from '../src/workspace/ReportRecordLayout';
import { useState } from 'react';

beforeEach(() =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  ),
);
afterEach(() => vi.unstubAllGlobals());
const item = () =>
  safetyRecord({ ...safetyFixture(), report_id: reportId, replies_enabled: true }, safetyId);
function setup(fail = false) {
  const data = {
    report: reportRecord(reportFixture(), reportId),
    appeal: null,
    owner: null,
    restricted: false,
  };
  data.report.media = [
    {
      slot: 'photo',
      kind: 'image',
      availability: 'available',
      bucket: 'post-media',
      path: 'fixture/photo.jpg',
    },
  ];
  data.report.capturedAt = '2026-12-05T12:00:00Z';
  data.report.originalAvailable = false;
  const read = vi.fn(async () => {
    if (fail) throw Error('Denied');
    return data;
  });
  const readEvidence = vi.fn(async () => ({
    url: 'https://synthetic.invalid/photo.jpg',
    expiresAt: Date.now() + 270000,
  }));
  const session = { realm: 'employee', identity: 'reviewer', epoch: 1 };
  const controller = {
    getSnapshot: () => ({
      session,
      operator: { capabilities: { moderation_read: true, legal_read: true } },
    }),
    read,
    readEvidence,
  } as unknown as EmployeeSessionController;
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  function View() {
    const [tab, setTab] = useState(0);
    return (
      <QueryClientProvider client={cache}>
        <MemoryRouter>
          <ReportRecordLayout
            casePanel
            persistentReview
            title="Test request"
            reference="SAFE-0001"
            description="Removal request"
            action={null}
            back="/moderation/removal-requests"
            tab={tab}
            setTab={setTab}
            tabLabels={['Review', 'Related cases', 'Activity']}
            panels={[
              <DevelopmentRemovalReview key="review" item={item()} controller={controller} />,
              <div key="related">Related case history</div>,
              <div key="activity">Recorded activity</div>,
            ]}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );
  }
  render(<View />);
  return { read, readEvidence };
}
it('keeps the original request with the retained photo and preserves media across history toggles', async () => {
  const calls = setup();
  const photo = await screen.findByRole('img', { name: 'Reported photo' });
  expect(
    within(screen.getByRole('region', { name: 'Removal request' })).getByText(
      'Synthetic request statement',
    ),
  ).toBeVisible();
  expect(screen.queryByText('Synthetic report note')).not.toBeInTheDocument();
  expect(screen.getByText('Deleted · review copy retained')).toBeVisible();
  expect(screen.queryByText('Reported content is no longer available.')).not.toBeInTheDocument();
  expect(screen.queryByText('No information exchanges yet.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Related cases' }));
  expect(screen.getByText('Related case history')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Activity' }));
  expect(screen.getByText('Recorded activity')).toBeVisible();
  expect(screen.getByRole('img', { name: 'Reported photo' })).toBe(photo);
  expect(calls.read).toHaveBeenCalledTimes(1);
  expect(calls.readEvidence).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link', { name: 'Review linked report' })).toHaveAttribute(
    'href',
    `/moderation/removal-requests/report/${reportId}?request=${safetyId}`,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Submission details' }));
  expect(screen.getByText('fixture@example.com')).toBeVisible();
});
it('shows denied evidence as unavailable rather than removed or an empty success', async () => {
  setup(true);
  expect(
    await screen.findByText('Could not verify linked content. This does not establish removal.'),
  ).toBeVisible();
  expect(screen.getByText('Synthetic request statement')).toBeVisible();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
it('shows the closure outcome without suggesting unavailable actions or missing removal checks', () => {
  const controller = {
    getSnapshot: () => ({ session: { realm: 'employee', identity: 'reviewer', epoch: 1 } }),
    read: vi.fn(),
  } as unknown as EmployeeSessionController;
  const data = {
    ...item(),
    reportId: null,
    closedAt: '2026-12-06T12:00:00Z',
    state: 'not_actionable',
    response: 'Synthetic request closed without removal.',
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <DevelopmentRemovalReview item={data} controller={controller} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.getByText('No content was linked to this request.')).toBeVisible();
  expect(screen.getByText(data.response)).toBeVisible();
  expect(screen.queryByText('Access revocation verification')).not.toBeInTheDocument();
  expect(screen.queryByText('Identical-copy review')).not.toBeInTheDocument();
  expect(controller.read).not.toHaveBeenCalled();
});
