import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import { PlatformDeviceProblems } from './PlatformDeviceProblems';
import { OperationsMobile } from '../connected/OperationsMobile';
import { deviceProblems } from './device-problems';

const now = Date.now();
const event = { journey: 'diag:synthetic-account-0001', sequence: 1, phase: 'profile_save' as const,
  outcome: 'unconfirmed' as const, observedAt: now - 1000, elapsedMs: 100, offline: true };
const account = { journey: event.journey, platform: 'ios' as const, received_at: new Date(now).toISOString(), limited: false, events: [event] };
const submission = { ...account, journey: 'diag:synthetic-submission-0001', phase: 'upload' as const,
  first_failed_at: account.received_at, last_failed_at: account.received_at, recovered_at: null,
  events: [{ ...event, journey: 'diag:synthetic-submission-0001', phase: 'upload' as const, outcome: 'failed' as const }] };
const data: EmployeeHealth['mobile_workflows'] = {
  status: 'ready', checked_at: account.received_at, rows: [],
  account_history: { status: 'ready', limited: false, rows: [account] },
  submission_history: { status: 'ready', limited: false, rows: [submission] },
};
const props = { data, failed: false, paused: false, onOpen: vi.fn() };

it('links each reported problem to its exact history, separately from service health', () => {
  render(<PlatformDeviceProblems {...props} />);
  expect(screen.getByText('Result unconfirmed')).toBeVisible();
  expect(screen.getByText('No recovery reported')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'View Save profile ios history' }));
  expect(props.onOpen).toHaveBeenLastCalledWith({ kind: 'account', journey: account.journey });
  fireEvent.click(screen.getByRole('button', { name: 'View Photo upload ios history' }));
  expect(props.onOpen).toHaveBeenLastCalledWith({ kind: 'submission', journey: submission.journey });
  fireEvent.click(screen.getByRole('button', { name: 'View all history' }));
  expect(props.onOpen).toHaveBeenLastCalledWith();
});

it('updates recovery for the same attempt and does not mistake a validation rejection for an outage', () => {
  const recovered = { ...account, events: [event, { ...event, sequence: 2, outcome: 'confirmed' as const, observedAt: now, offline: false }] };
  const view = render(<PlatformDeviceProblems {...props} />);
  view.rerender(<PlatformDeviceProblems {...props} data={{ ...data,
    account_history: { status: 'ready', limited: false, rows: [recovered] },
    submission_history: { status: 'ready', limited: false, rows: [{ ...submission, recovered_at: account.received_at }] },
  }} />);
  expect(screen.getByText('Recovered')).toBeVisible();
  expect(screen.getByText('Stage recovered')).toBeVisible();
  for (const outcome of ['rejected', 'signed_out', 'confirmation_needed', 'confirmed'] as const) {
    expect(deviceProblems({ ...data, account_history: { status: 'ready', limited: false,
      rows: [{ ...account, events: [{ ...event, outcome }] }] } }, 'account')).toEqual([]);
  }
  const rows = deviceProblems({ ...data, account_history: { status: 'ready', limited: false,
    rows: [recovered, { ...account, journey: 'diag:pending-0002' }] } }, 'account');
  expect(rows.map(row => row.recovered)).toEqual([false, true]);
  expect(deviceProblems({ ...data, submission_history: { status: 'ready', limited: true,
    rows: [{ ...submission, limited: true, recovered_at: account.received_at,
      events: [{ ...submission.events[0]!, outcome: 'confirmed' }] }] } }, 'submission')[0]?.state).toBe('Stage recovered');
});

it('keeps missing, failed, disabled, limited and stale evidence explicit', () => {
  const view = render(<PlatformDeviceProblems {...props} failed />);
  expect(screen.getByText('Device reports could not be checked.')).toBeVisible();
  expect(screen.queryByText('Result unconfirmed')).not.toBeInTheDocument();
  view.rerender(<PlatformDeviceProblems {...props} data={{ ...data, status: 'disabled' }} />);
  expect(screen.getByText('Device reporting is not enabled.')).toBeVisible();
  view.rerender(<PlatformDeviceProblems {...props} data={{ ...data, checked_at: new Date(now - 240000).toISOString(),
    account_history: { status: 'ready', limited: true, rows: [] },
    submission_history: { status: 'unavailable', limited: false, rows: [] } }} />);
  expect(screen.getByText(/Showing previously received history/)).toBeVisible();
  expect(screen.getByText(/counts are not complete/)).toBeVisible();
  expect(screen.getByText('History unavailable.')).toBeVisible();
  expect(screen.getByText(/No problems in the received history/)).toBeVisible();
});

it.each(['account', 'submission'] as const)('opens and focuses the selected %s history and retains expansion through recovery', kind => {
  const journey = kind === 'account' ? account.journey : submission.journey;
  const view = render(<OperationsMobile data={data} loading={false} failed={false} retry={vi.fn()} deviceTarget={{ kind, journey }} />);
  const selected = screen.getByRole('button', { name: kind === 'account' ? /Result unconfirmed/ : /No recovery reported/ });
  expect(selected).toHaveAttribute('aria-expanded', 'true');
  expect(selected).toHaveFocus();
  view.rerender(<OperationsMobile data={{ ...data,
    account_history: { status: 'ready', limited: false, rows: [{ ...account, events: [event, { ...event, sequence: 2, outcome: 'confirmed', offline: false }] }] },
    submission_history: { status: 'ready', limited: false, rows: [{ ...submission, recovered_at: account.received_at }] },
  }} loading={false} failed={false} retry={vi.fn()} deviceTarget={{ kind, journey }} />);
  expect(selected).toHaveAttribute('aria-expanded', 'true');
  expect(selected).toHaveTextContent(/Recovered|Stage recovered/);
});

it('does not silently redirect a missing attempt to an unrelated record', () => {
  render(<OperationsMobile data={data} loading={false} failed={false} retry={vi.fn()} deviceTarget={{ kind: 'account', journey: 'diag:missing-0001' }} />);
  expect(screen.getByText(/That attempt is no longer/)).toBeVisible();
  expect(screen.getByRole('button', { name: /Result unconfirmed/ })).toHaveAttribute('aria-expanded', 'false');
});
