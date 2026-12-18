import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { completionHealth } from '../../../../packages/portal-data/src/completion-health';
import { completionFixture } from '../../../../tests/completion-health-fixture';
import { completionChecks } from './completion-health-checks';
import { PlatformCompletionHealth } from './PlatformCompletionHealth';

it('updates failures, stale readings and recovery without remounting', () => {
  const good = completionFixture();
  const view = render(<PlatformCompletionHealth data={completionHealth(good)} failed={false} />);
  expect(screen.getByText('Reward entries match')).toBeVisible();
  view.rerender(
    <PlatformCompletionHealth
      data={completionHealth({ ...good, matched: 1, missing: 1, sparks: 20 })}
      failed={false}
    />,
  );
  expect(screen.getByText(/1 completions have a missing reward/)).toBeVisible();
  view.rerender(<PlatformCompletionHealth data={completionHealth(good)} failed />);
  expect(screen.queryByText('Reward entries match')).not.toBeInTheDocument();
  expect(screen.getByText('Current completion and reward health is not verified.')).toBeVisible();
  view.rerender(
    <PlatformCompletionHealth
      data={completionHealth(completionFixture(new Date(Date.now() - 181000).toISOString()))}
      failed={false}
    />,
  );
  expect(screen.getAllByText('Outdated')).toHaveLength(2);
  view.rerender(
    <PlatformCompletionHealth
      data={completionHealth({
        ...good,
        failed_at: good.observed_at,
        recovered_at: good.observed_at,
      })}
      failed={false}
    />,
  );
  expect(screen.getByText(/^Recovered/)).toBeVisible();
  expect(screen.getByText('Reward entries match')).toBeVisible();
});
it('does not call empty, excluded or limited observations healthy', () => {
  const fixture = completionFixture();
  for (const value of [
    undefined,
    { status: 'empty', observed_at: fixture.observed_at },
    { ...fixture, checked: 0, matched: 0, sparks: 0 },
    { ...fixture, matched: 0, unverified: 2, sparks: 0 },
    { ...fixture, checked: 100, matched: 100, sparks: 2000, limited: true },
  ]) {
    const checks = completionChecks(completionHealth(value), Date.now());
    expect(checks[1]?.state).toBe('unknown');
  }
  expect(
    completionChecks(
      completionHealth({ ...fixture, matched: 0, duplicate: 1, mismatched: 1, sparks: 0 }),
      Date.now(),
    )[1]?.state,
  ).toBe('watch');
});
