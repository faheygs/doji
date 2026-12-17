import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PlatformHealthIncidents } from './PlatformHealthIncidents';
import { platformIncidents } from '../../../../packages/portal-data/src/platform-incidents';
import { incidentsFixture } from '../../../../tests/platform-incidents-fixture';
it('shows failure, keeps history on stale/failed reads, and displays confirmed recovery in place', () => {
  const value = incidentsFixture();
  const view = render(<PlatformHealthIncidents data={platformIncidents(value)} failed={false} />);
  expect(screen.getByText(/Cleanup attempt failed · Post media/)).toBeVisible();
  expect(screen.getByText('Unresolved')).toBeVisible();
  view.rerender(<PlatformHealthIncidents data={platformIncidents(value)} failed />);
  expect(screen.getByText(/Incident tracking unavailable/)).toBeVisible();
  expect(screen.queryByText(/1 unresolved/)).not.toBeInTheDocument();
  view.rerender(
    <PlatformHealthIncidents
      data={platformIncidents({
        ...value,
        observed_at: new Date(Date.now() - 181000).toISOString(),
      })}
      failed={false}
    />,
  );
  expect(screen.getByText(/Reading outdated/)).toBeVisible();
  value.incidents[0]!.ended_at = value.observed_at;
  value.incidents[0]!.ended_reason = 'recovered';
  value.open_signals = [];
  view.rerender(<PlatformHealthIncidents data={platformIncidents(value)} failed={false} />);
  expect(screen.getByText(/^Recovered /)).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
it('distinguishes empty, disabled and unavailable incident history', () => {
  const value = { ...incidentsFixture(), incidents: [], open_signals: [] };
  const view = render(<PlatformHealthIncidents data={platformIncidents(value)} failed={false} />);
  expect(screen.getByText(/No readiness or cleanup incidents recorded/)).toBeVisible();
  view.rerender(<PlatformHealthIncidents data={{ status: 'disabled' }} failed={false} />);
  expect(screen.getByText('Tracking is not enabled.')).toBeVisible();
  view.rerender(<PlatformHealthIncidents data={undefined} failed={false} />);
  expect(screen.getByText(/Incident tracking unavailable/)).toBeVisible();
  expect(screen.queryByText(/No readiness or cleanup incidents recorded/)).not.toBeInTheDocument();
});
