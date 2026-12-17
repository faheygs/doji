import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { AccessHistory } from '@doji/portal-data/employee-access';
import { EmployeeAccessHistoryEntry } from './EmployeeAccessHistoryEntry';

afterEach(cleanup);
const row: AccessHistory = { request_id: 'synthetic', actor_name: 'Gavin Fahey', action: 'replace-members', reason: 'Retained audit reason.', occurred_at: '2026-12-16T10:00:00Z', result: { before: { name: 'Reviewers', members: ['a', 'b'] }, after: { name: 'Reviewers', members: ['a'] } } };
const people = [{ id: 'a', name: 'Alex Morgan' }, { id: 'b', name: 'Bailey Chen' }];
it('names who removed whom and when without accordions or audit payload text', () => {
  render(<EmployeeAccessHistoryEntry row={row} people={people} />);
  expect(screen.getByText(/Gavin Fahey removed Bailey Chen/)).toBeVisible();
  expect(document.querySelector('time')).toHaveAttribute('datetime', row.occurred_at);
  expect(screen.queryByText(row.reason)).not.toBeInTheDocument();
  expect(screen.queryByText(/^Before:/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
it('names additions and removals separately', () => {
  render(<EmployeeAccessHistoryEntry row={{ ...row, result: { before: { members: ['b'] }, after: { members: ['a'] } } }} people={people} />);
  expect(screen.getByText(/Gavin Fahey added Alex Morgan/)).toBeVisible();
  expect(screen.getByText(/Gavin Fahey removed Bailey Chen/)).toBeVisible();
});
it('uses actual role labels and does not invent missing member names', () => {
  const view = render(<EmployeeAccessHistoryEntry row={{ ...row, action: 'replace', result: { before: { roles: ['operations'] }, after: { roles: ['business_reviewer'] } } }} />);
  expect(screen.getByText(/Gavin Fahey removed Operations/)).toBeVisible();
  expect(screen.getByText(/Gavin Fahey added Business reviewer/)).toBeVisible();
  view.rerender(<EmployeeAccessHistoryEntry row={row} />);
  expect(screen.getByText(/a member no longer in the directory/)).toBeVisible();
});
it('handles group creation and unknown snapshots truthfully', () => {
  const view = render(<EmployeeAccessHistoryEntry row={{ ...row, action: 'create-group' }} people={people} />);
  expect(screen.getByText(/Gavin Fahey created the group with Alex Morgan/)).toBeVisible();
  view.rerender(<EmployeeAccessHistoryEntry row={{ ...row, result: {} }} people={people} />);
  expect(screen.getByText(/Gavin Fahey updated the group/)).toBeVisible();
});
