import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { CleanupExplanations } from './CleanupExplanations';
import { platformProgress } from '../../../../packages/portal-data/src/platform-progress';
import { platformIncidents } from '../../../../packages/portal-data/src/platform-incidents';
import { progressFixture } from '../../../../tests/platform-progress-fixture';
import { incidentsFixture } from '../../../../tests/platform-incidents-fixture';

it('separates evidence holds, claim waits, retry eligibility and unknown pending reasons', () => {
  const value = progressFixture();
  Object.assign(value.cleanup.accounts, {
    count: 3,
    retained: 1,
    waiting: 1,
    pending: 1,
    oldest_at: value.cleanup.observed_at,
  });
  const cleanup = platformProgress(value).cleanup;
  if (cleanup.status !== 'ready') throw Error('Synthetic cleanup fixture must be valid');
  const details = incidentsFixture();
  const view = render(
    <CleanupExplanations
      cleanup={cleanup}
      details={platformIncidents({ ...details, account_wait_until: details.observed_at })}
    />,
  );
  expect(screen.getByText(/cleanup failure is unresolved/)).toBeVisible();
  expect(screen.getByText(/Review evidence is protected/)).toBeVisible();
  expect(screen.getByText(/Retained accounts still exist/)).toBeVisible();
  expect(screen.getByText(/Earliest claim expiry/)).toBeVisible();
  expect(screen.getByText(/Earliest eligibility/)).toBeVisible();
  expect(screen.getByText(/exact blocking reason has not been recorded/)).toBeVisible();
  expect(screen.getByText(/Eligibility is not a scheduled run time/)).toBeVisible();
  view.rerender(
    <CleanupExplanations
      cleanup={cleanup}
      details={platformIncidents({
        ...details,
        observed_at: new Date(Date.now() - 181000).toISOString(),
      })}
    />,
  );
  expect(screen.queryByText(/Earliest claim expiry/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Last attempt:/)).not.toBeInTheDocument();
  expect(screen.getByText(/active cleanup claim/)).toBeVisible();
});
