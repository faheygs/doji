import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { appealRecord, type ModerationRecord } from '@doji/portal-data/moderation-record';
import { appealFixture, appealId } from '../../../../tests/moderation-fixture';
import { ModerationHistory } from './ModerationHistory';

it('loads collapsed history only on demand and retains original and appeal reasons', async () => {
  const network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(Error('Unexpected request'));
  try {
    const raw = appealFixture();
    const appeal = appealRecord(
      {
        ...raw,
        appeal: {
          ...raw.appeal,
          status: 'upheld',
          review_reason: 'Independent synthetic appeal assessment',
          reviewed_at: '2026-12-15T12:00:00Z',
        },
      },
      appealId,
    );
    const item: ModerationRecord = {
      appeal,
      report: appeal.report,
      owner: null,
      restricted: false,
    };
    render(<ModerationHistory item={item} />);
    expect(screen.queryByText('Original synthetic rationale')).not.toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Case history' });
    fireEvent.click(toggle);
    expect(await screen.findByText('Original synthetic rationale')).toBeVisible();
    expect(screen.getByText('Independent synthetic appeal assessment')).toBeVisible();
    expect(screen.getByText('Please review the original decision.')).toBeVisible();
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(screen.queryByText('Original synthetic rationale')).not.toBeInTheDocument(),
    );
    fireEvent.click(toggle);
    expect(await screen.findByText('Independent synthetic appeal assessment')).toBeVisible();
    expect(network).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
  }
});
