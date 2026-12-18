import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import { SubmissionHistory } from './SubmissionHistory';

type History = NonNullable<EmployeeHealth['mobile_workflows']['submission_history']>;
const at = '2026-12-18T18:00:00.000Z';
const later = '2026-12-18T18:01:00.000Z';
const row = {
  journey: 'diag:synthetic-journey-0001', platform: 'ios' as const, phase: 'upload' as const,
  first_failed_at: at, last_failed_at: at, recovered_at: null, received_at: at, limited: false,
  events: [{ journey: 'diag:synthetic-journey-0001', sequence: 1, phase: 'upload' as const,
    outcome: 'failed' as const, observedAt: Date.parse(at), elapsedMs: 40, offline: true }],
};
it('updates the same expanded attempt from failure to recovery when authorized data changes', () => {
  const initial: History = { status: 'ready', limited: false, rows: [row] };
  const view = render(<SubmissionHistory data={initial} />);
  fireEvent.click(screen.getByRole('button', { name: /No recovery reported/ }));
  expect(screen.getByRole('cell', { name: 'Device reported offline' })).toBeVisible();
  view.rerender(<SubmissionHistory data={{ ...initial, rows: [{ ...row, recovered_at: later,
    received_at: later, events: [...row.events, { ...row.events[0]!, sequence: 2,
      observedAt: Date.parse(later), outcome: 'confirmed', elapsedMs: 60000, offline: false }] }] }} />);
  expect(screen.getByRole('button', { name: /Stage recovered/ })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('cell', { name: 'Successful response' })).toBeVisible();
  expect(screen.queryByText('No recovery reported')).not.toBeInTheDocument();
});
it('does not label an unavailable read as an empty or successful history', () => {
  render(<SubmissionHistory data={{ status: 'unavailable', limited: false, rows: [] }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('could not be checked');
  expect(screen.queryByText(/No submission failure history received/)).not.toBeInTheDocument();
});
it('discloses empty and bounded coverage without claiming every submission succeeded', () => {
  render(<SubmissionHistory data={{ status: 'ready', limited: true, rows: [] }} />);
  expect(screen.getByText(/not a complete failure count/)).toBeVisible();
  expect(screen.getByText(/does not confirm that every submission succeeded/)).toBeVisible();
});
