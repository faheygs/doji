import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PlatformHealthOverview } from './PlatformHealthOverview';
import type { HealthCheck } from './platform-health-model';

const check: HealthCheck = {
  id: 'app',
  name: 'App errors',
  state: 'watch',
  label: 'Needs attention',
  detail: 'One unresolved issue group.',
  action: 'Review app issues',
  section: 1,
};
const props = { checks: [check], loading: false, failed: false, paused: false };
it('shows an actionable summary and opens the matching detail', () => {
  const onOpen = vi.fn();
  render(<PlatformHealthOverview {...props} onOpen={onOpen} />);
  const attention = screen.getByRole('region', { name: 'Needs attention' });
  fireEvent.click(within(attention).getByRole('button', { name: 'Review app issues' }));
  expect(onOpen).toHaveBeenCalledWith(1);
  fireEvent.click(screen.getByRole('button', { name: 'Details for App errors' }));
  expect(onOpen).toHaveBeenCalledTimes(2);
  expect(screen.getByText('Measured checks only—not a whole-app uptime guarantee.')).toBeVisible();
});
it('does not show an all-clear while loading, offline or after failure', () => {
  const view = render(<PlatformHealthOverview {...props} loading onOpen={vi.fn()} />);
  expect(screen.getByRole('status', { name: 'Loading platform health' })).toBeVisible();
  expect(screen.queryByText('Checks clear')).not.toBeInTheDocument();
  for (const state of [
    { failed: true, paused: false },
    { failed: false, paused: true },
  ]) {
    view.rerender(<PlatformHealthOverview {...props} {...state} checks={[]} onOpen={vi.fn()} />);
    expect(screen.getByText('Current health is unverified')).toBeVisible();
    expect(
      screen.queryByText('No problems flagged by the available readings.'),
    ).not.toBeInTheDocument();
  }
});
it('leaves unmeasured checks visibly unknown and coverage reachable', () => {
  const onOpen = vi.fn();
  render(
    <PlatformHealthOverview
      {...props}
      checks={[{ ...check, state: 'unknown', label: 'No recent traffic' }]}
      onOpen={onOpen}
    />,
  );
  expect(screen.getByText('Some checks need more data')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'View monitoring coverage' }));
  expect(onOpen).toHaveBeenCalledWith(6);
});
