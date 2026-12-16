import { expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { EmployeeGroups } from './EmployeeGroups';

const group = { id: '10000000-0000-4000-8000-000000000001', name: 'Reviewers', revision: 1, members: ['member-a'] };
it('uses linked cards with names and member counts, not a table', () => {
  render(<MemoryRouter><Routes><Route path="/" element={<EmployeeGroups groups={[group]} />} />
    <Route path="/administration/access/groups/:id" element={<h1>Group detail</h1>} /></Routes></MemoryRouter>);
  expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  expect(screen.getByText('1 member')).toBeVisible();
  fireEvent.click(screen.getByRole('link', { name: 'Reviewers 1 member' }));
  expect(screen.getByRole('heading', { name: 'Group detail' })).toBeVisible();
});
it('shows a useful empty state', () => {
  render(<MemoryRouter><EmployeeGroups groups={[]} /></MemoryRouter>);
  expect(screen.getByText('No groups yet. Create a group to get started.')).toBeVisible();
});
