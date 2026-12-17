import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { healthSnapshot } from '@doji/portal-data/employee-health';
import { PlatformHealthProgress } from './PlatformHealthProgress';
import { progressChecks } from './platform-progress-checks';
import { progressFixture } from '../../../../tests/platform-progress-fixture';

function data(value: unknown) {
  return healthSnapshot({ operational: {}, sentry: {}, workflows: { progress: value } });
}
it('groups readiness and cleanup without calling held evidence a failure', () => {
  const readings = data(progressFixture());
  render(<PlatformHealthProgress data={readings} failed={false} />);
  expect(screen.getByRole('region', { name: 'Doji readiness' })).toBeVisible();
  expect(screen.getByText('Media · 2 queued')).toBeVisible();
  expect(screen.getByText(/1 protected for review/)).toBeVisible();
  expect(
    progressChecks(readings, Date.now()).find((row) => row.id === 'cleanup-progress')?.label,
  ).toBe('Held or waiting');
});
it('keeps failures, old readings and recovery explicit on the same mounted screen', () => {
  const view = render(<PlatformHealthProgress data={data(progressFixture())} failed={false} />);
  view.rerender(<PlatformHealthProgress data={data(progressFixture())} failed />);
  expect(screen.queryByText('Media · 2 queued')).not.toBeInTheDocument();
  expect(screen.getAllByText(/Reading unavailable/)).toHaveLength(2);
  view.rerender(
    <PlatformHealthProgress
      data={data(progressFixture(new Date(Date.now() - 181000).toISOString()))}
      failed={false}
    />,
  );
  expect(screen.getAllByText(/Reading outdated/)).toHaveLength(2);
  view.rerender(<PlatformHealthProgress data={data(progressFixture())} failed={false} />);
  expect(screen.getByText('Media · 2 queued')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
it('shows actionable configuration failures without claiming delivery success', () => {
  const fixture = progressFixture();
  const changed = {
    ...fixture,
    readiness: {
      ...fixture.readiness,
      next: {
        ...fixture.readiness.next,
        state: 'needs_attention',
        issues: ['invalid_poll_options'],
      },
    },
  };
  const readings = data(changed);
  render(<PlatformHealthProgress data={readings} failed={false} />);
  expect(screen.getByText('Correct the poll choices.')).toBeVisible();
  expect(progressChecks(readings, Date.now())[0]?.state).toBe('watch');
});
