import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { reportRecord, type ModerationRecord } from '@doji/portal-data/moderation-record';
import { reportFixture, reportId } from '../../../tests/moderation-fixture';
import { contentObservationFixture } from '../../../tests/comment-content-fixture';
import { SystemReportObservation } from '../src/review/SystemReportObservation';

it('separates the preserved comment, matching reason and tentative finding', () => {
  const item = {
    report: reportRecord({ ...reportFixture(), ...contentObservationFixture() }, reportId),
  } as ModerationRecord;
  render(<SystemReportObservation item={item} />);
  expect(screen.getByText('Comment as submitted')).toBeVisible();
  expect(screen.getByText('I will hurt you')).toBeVisible();
  expect(screen.getByText('Possible direct threat')).toBeVisible();
  expect(screen.getByText('Why this was flagged')).toBeVisible();
  expect(screen.getByText(/not a violation finding/)).toBeVisible();
  expect(screen.queryByText(/cooldown episodes/)).not.toBeInTheDocument();
  expect(screen.queryByText('Request information')).not.toBeInTheDocument();
});
it('distinguishes an unposted attempt from prior accepted comments', () => {
  const fixture = contentObservationFixture();
  const item = {
    report: reportRecord(
      {
        ...reportFixture(),
        ...fixture,
        system_observation: {
          ...fixture.system_observation,
          comment_id: null,
          finding: 'repeated_personal_attack',
          priority: 'standard',
          body: "You're an idiot",
          matches: ["you're an idiot"],
          context: [
            { comment_id: reportId, created_at: '2026-12-08T11:59:30Z', body: 'You are an idiot' },
          ],
        },
      },
      reportId,
    ),
  } as ModerationRecord;
  render(<SystemReportObservation item={item} />);
  expect(screen.getByText('Blocked attempt — not posted')).toBeVisible();
  expect(screen.getByText('Earlier comments in the same thread')).toBeVisible();
  expect(screen.getByText('You are an idiot')).toBeVisible();
});
