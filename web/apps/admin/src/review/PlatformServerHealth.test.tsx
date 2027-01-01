import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PlatformServerHealth } from './PlatformServerHealth';
import { serverHealth } from '../../../../packages/portal-data/src/server-health';
import { serverHealthFixture } from '../../../../tests/server-health-fixture';
it('separates failures, recovery, no traffic and outdated readings without refresh', () => {
  const fixture = serverHealthFixture();
  const view = render(<PlatformServerHealth data={serverHealth(fixture)} failed={false} />);
  expect(screen.getByText('Needs review')).toBeVisible();
  expect(screen.getAllByText('No recorded requests')).toHaveLength(4);
  expect(screen.getByText(/No recovery observed/)).toBeVisible();
  const recovery = { ...fixture, rows: [{ ...fixture.rows[0], outcome: 'success' }], history: [{ ...fixture.history[0], recovered_at: new Date().toISOString() }] };
  view.rerender(<PlatformServerHealth data={serverHealth(recovery)} failed={false} />);
  expect(screen.getByText(/Recovery observed/)).toBeVisible();
  expect(screen.queryByText('Needs review')).not.toBeInTheDocument();
  view.rerender(<PlatformServerHealth data={serverHealth(serverHealthFixture(Date.now() - 200000))} failed={false} />);
  expect(screen.getByRole('alert')).toHaveTextContent('outdated');
  expect(screen.queryByText('No errors observed')).not.toBeInTheDocument();
});
it('shows collector access failures without claiming an app outage', () => {
  render(<PlatformServerHealth data={serverHealth({ status: 'unavailable', attempted_at: new Date().toISOString(), failure: 'access_denied', history: [] })} failed={false} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Check the Staging read token and its expiry');
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
