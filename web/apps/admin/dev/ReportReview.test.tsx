import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { reportRecord, type ModerationRecord } from '@doji/portal-data/moderation-record';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { reportFixture, reportId, decisionId } from '../../../tests/moderation-fixture';
import { ReportReview } from '../src/review/ReportReview';
import { ReportActivity } from '../src/review/ReportActivity';

function record(): ModerationRecord {
  return {
    report: reportRecord(
      {
        ...reportFixture(),
        reporter: { id: reportId, display_name: 'Reporter fixture' },
        reported_user: { id: reportId, display_name: 'Subject fixture' },
        created_at: '2026-11-23T18:00:00Z',
        workflow_history: [
          {
            action: 'report.reassigned',
            occurred_at: '2026-11-23T18:01:00Z',
            actor: { display_name: 'Staff fixture' },
            reason: 'Specialist handover',
          },
          {
            action: 'report.information_requested',
            occurred_at: '2026-11-23T18:02:00Z',
            actor: { display_name: 'Staff fixture' },
          },
        ],
      },
      reportId,
    ),
    appeal: null,
    restricted: false,
    owner: null,
  };
}
const information = {
  unavailable: false,
  hasMore: false,
  rows: [
    {
      id: reportId,
      report_id: reportId,
      question: 'Private full question',
      created_at: '2026-11-23T18:02:00Z',
      response: 'Private full response',
      responded_at: '2026-11-23T18:03:00Z',
    },
  ],
};

it('puts the complaint, current evidence and actual context in one review without fabricating a finding', () => {
  render(
    <ReportReview
      controller={{} as EmployeeSessionController}
      item={record()}
      conversation={<div>Conversation slot</div>}
      escalation={null}
    />,
  );
  for (const text of [
    'Reporter fixture',
    'Subject fixture',
    'Synthetic report note',
    'Current synthetic caption',
    'Synthetic Doji',
    'Friends',
    'Conversation slot',
  ])
    expect(screen.getByText(text)).toBeVisible();
  expect(screen.getByText(/Current content, not a snapshot/)).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Policy assessment' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Recorded decision' })).not.toBeInTheDocument();
});

it('keeps account status with the reported person rather than an empty context card', () => {
  const item = record();
  item.report.targetKind = 'account';
  item.report.context.content_state = 'active';
  item.report.evidence.caption = '';
  render(
    <ReportReview
      controller={{} as EmployeeSessionController}
      item={item}
      conversation={null}
      escalation={null}
    />,
  );
  expect(screen.getByText('Account status: active')).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Account context' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Reported content' })).not.toBeInTheDocument();
});

it('keeps preserved content visible after deletion and labels its provenance', () => {
  const item = record();
  item.report.capturedAt = '2026-12-05T12:00:00Z';
  item.report.originalAvailable = false;
  render(
    <ReportReview
      controller={{} as EmployeeSessionController}
      item={item}
      conversation={null}
      escalation={null}
    />,
  );
  expect(screen.getByText('Deleted · review copy retained')).toBeVisible();
  expect(screen.getByText(/Preserved when reported/)).toBeVisible();
  expect(screen.getByText('Current synthetic caption')).toBeVisible();
  expect(screen.queryByText('Reported content is no longer available.')).not.toBeInTheDocument();
  expect(screen.queryByText(/Current content, not a snapshot/)).not.toBeInTheDocument();
});

it('groups the photo and its details together separately from the complaint', async () => {
  const item = record();
  item.report.media = [
    {
      slot: 'photo',
      kind: 'image',
      availability: 'available',
      bucket: 'post-media',
      path: 'synthetic/photo.jpg',
    },
  ];
  const readEvidence = vi.fn().mockResolvedValue({
    url: 'https://synthetic.invalid/photo.jpg',
    expiresAt: Date.now() + 270000,
  });
  render(
    <ReportReview
      controller={{ readEvidence } as unknown as EmployeeSessionController}
      item={item}
      conversation={<div>Conversation slot</div>}
      escalation={null}
    />,
  );
  expect(
    within(screen.getByRole('region', { name: 'Complaint' })).getByText('Synthetic report note'),
  ).toBeVisible();
  const media = screen.getByRole('region', { name: 'Reported content' });
  expect(await within(media).findByRole('img', { name: 'Reported photo' })).toBeVisible();
  expect(within(media).getByText('Synthetic Doji')).toBeVisible();
  expect(within(media).getByText('Current synthetic caption')).toBeVisible();
  expect(within(media).queryByText('Synthetic report note')).not.toBeInTheDocument();
  expect(
    within(screen.getByRole('region', { name: 'Complaint' })).queryByText('Synthetic Doji'),
  ).not.toBeInTheDocument();
  expect(screen.getAllByText('Conversation slot')).toHaveLength(1);
  expect(readEvidence).toHaveBeenCalledTimes(1);
});

it('shows the saved wire-format notice and keeps decision rationale out of the complaint', () => {
  const item = record();
  item.report = reportRecord(
    {
      ...reportFixture(),
      status: 'dismissed',
      notes: 'Internal reviewer rationale',
      current_decision: {
        id: decisionId,
        action: 'no_violation',
        rationale: 'Internal reviewer rationale',
        user_notice: 'Saved member-facing notice',
      },
    },
    reportId,
  );
  render(
    <ReportReview
      controller={{} as EmployeeSessionController}
      item={item}
      conversation={null}
      escalation={null}
    />,
  );
  expect(screen.getByText('Original reporter statement unavailable.')).toBeVisible();
  expect(screen.getAllByText('Internal reviewer rationale')).toHaveLength(1);
  expect(screen.getByText('Saved member-facing notice')).toBeVisible();
});

it('keeps a preserved complaint visible alongside a different recorded decision', () => {
  const item = record();
  item.report = reportRecord(
    {
      ...reportFixture(),
      status: 'dismissed',
      notes: 'Reviewer-only reason',
      reporter_statement_contract: 1,
      reporter_statement: 'Original preserved complaint',
      current_decision: {
        id: decisionId,
        action: 'no_violation',
        rationale: 'Reviewer-only reason',
      },
    },
    reportId,
  );
  render(
    <ReportReview
      controller={{} as EmployeeSessionController}
      item={item}
      conversation={null}
      escalation={null}
    />,
  );
  expect(screen.getByText('Original preserved complaint')).toBeVisible();
  expect(screen.getAllByText('Reviewer-only reason')).toHaveLength(1);
});

it('shows actions and response events once, not duplicated message bodies, and opens Review', () => {
  const open = vi.fn();
  render(<ReportActivity item={record()} information={information} openConversation={open} />);
  expect(screen.getByText('Reassigned')).toBeVisible();
  expect(screen.getByText('Specialist handover')).toBeVisible();
  expect(screen.getAllByText('Information requested')).toHaveLength(1);
  expect(screen.getAllByText('Reporter responded')).toHaveLength(1);
  expect(screen.queryByText('Private full question')).not.toBeInTheDocument();
  expect(screen.queryByText('Private full response')).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: 'Open Review' })[0]!);
  expect(open).toHaveBeenCalledTimes(1);
});

it('distinguishes failed and bounded history reads from empty history', () => {
  const item = record();
  item.report.history.workflow = null;
  render(
    <ReportActivity
      item={item}
      information={{ rows: [], unavailable: true, hasMore: true }}
      openConversation={vi.fn()}
    />,
  );
  expect(screen.getByText(/Staff action history is unavailable/)).toBeVisible();
  expect(screen.getByText(/Reporter response activity is unavailable/)).toBeVisible();
  expect(screen.getByText(/Response events cover the loaded exchanges/)).toBeVisible();
  expect(screen.queryByText('No activity returned.')).not.toBeInTheDocument();
});
