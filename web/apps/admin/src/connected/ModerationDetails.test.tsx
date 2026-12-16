import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { appealRecord, type ModerationRecord } from '@doji/portal-data/moderation-record';
import { appealFixture, appealId, moderatorId } from '../../../../tests/moderation-fixture';
import { ModerationDetails, ModerationSummary } from './ModerationDetails';

function fixture(preserved: boolean): ModerationRecord {
  const base = appealFixture();
  const appeal = appealRecord(
    {
      ...base,
      report_case: {
        ...base.report_case,
        reporter_statement_contract: 1,
        reporter_statement: 'Original synthetic complaint',
        notes: 'Later reviewer decision, not the complaint',
        ...(preserved
          ? {
              media_manifest: {
                ...base.report_case.media_manifest,
                source: 'report_intake',
                historical_snapshot: true,
                captured_at: '2026-12-05T12:00:00Z',
                original_available: false,
              },
            }
          : {}),
      },
    },
    appealId,
  );
  return { appeal, report: appeal.report, owner: null, restricted: false };
}

it('labels intake evidence separately from current content and decision-time snapshots', () => {
  render(<ModerationDetails data={fixture(true)} />);
  expect(screen.getByRole('heading', { name: 'Reported content' })).toBeVisible();
  expect(screen.getByText('Deleted · review copy retained')).toBeVisible();
  expect(screen.getByText(/reported version is preserved at intake/)).toBeVisible();
  expect(screen.queryByText('Current authorized record—not a historical snapshot.')).toBeNull();
});

it('does not claim legacy current content is a preserved snapshot', () => {
  render(<ModerationDetails data={fixture(false)} />);
  expect(screen.getByRole('heading', { name: 'Current content' })).toBeVisible();
  expect(screen.getByText(/A full historical content snapshot was not retained/)).toBeVisible();
});

it('shows the preserved complaint instead of mutable decision notes', () => {
  render(<ModerationSummary data={fixture(true)} actor={moderatorId} />);
  expect(screen.getByText('Original synthetic complaint')).toBeVisible();
  expect(screen.queryByText('Later reviewer decision, not the complaint')).toBeNull();
});
