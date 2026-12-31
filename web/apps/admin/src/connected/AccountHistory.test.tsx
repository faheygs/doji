import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import { AccountHistory } from './AccountHistory';
type History = NonNullable<EmployeeHealth['mobile_workflows']['account_history']>;
const event = { journey: 'diag:account-history-123', sequence: 1, phase: 'profile_save' as const,
  outcome: 'unconfirmed' as const, observedAt: Date.now() - 1000, elapsedMs: 10, offline: true };
const row = { journey: event.journey, platform: 'android' as const, received_at: new Date().toISOString(), limited: false, events: [event] };
it('keeps the disclosure open while an unconfirmed save becomes confirmed', () => {
  const data: History = { status: 'ready', limited: false, rows: [row] };
  const view = render(<AccountHistory data={data} />);
  fireEvent.click(screen.getByRole('button', { name: /Result unconfirmed/ }));
  expect(screen.getByText(/does not prove the operation failed/)).toBeVisible();
  view.rerender(<AccountHistory data={{ ...data, rows: [{ ...row, events: [...row.events,
    { ...event, sequence: 2, outcome: 'confirmed', observedAt: Date.now(), offline: false }] }] }} />);
  expect(screen.getByRole('button', { name: /Recovered/ })).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('cell', { name: 'Confirmed' })).toBeVisible();
});
it('does not call an expected rejection or an unrelated success recovery', () => {
  render(<AccountHistory data={{ status: 'ready', limited: false, rows: [{ ...row, events: [{ ...event, outcome: 'rejected' }] }] }} />);
  expect(screen.getByRole('button', { name: /Rejected by validation/ })).toBeVisible();
  expect(screen.queryByText(/Recovered/)).not.toBeInTheDocument();
});
it('distinguishes unavailable, disabled and empty without claiming health', () => {
  const view = render(<AccountHistory data={{ status: 'unavailable', limited: false, rows: [] }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('could not be checked');
  view.rerender(<AccountHistory data={undefined} />);
  expect(screen.getByRole('alert')).toHaveTextContent('not enabled');
  view.rerender(<AccountHistory data={{ status: 'ready', limited: false, rows: [] }} />);
  expect(screen.getByRole('alert')).toHaveTextContent('No account or profile observations');
  expect(screen.getByText(/missing reports do not prove health/)).toBeVisible();
});
