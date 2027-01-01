import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { portalKey } from '@doji/portal-data';
import { hrFixture } from '../../../../tests/hr-fixture';
import { teamActor } from '../../../../tests/team-fixture';
import { HrRecordPage } from './HrRecordPage';
import { HrTablePage } from './HrTablePage';

async function setup(id = teamActor, kind: 'employee' | 'onboarding' = 'employee') {
  const f = await hrFixture(), cache = f.controller.getSnapshot().cache!;
  const view = render(<MemoryRouter><QueryClientProvider client={cache}>
    <HrRecordPage controller={f.controller} kind={kind} id={id}/>
  </QueryClientProvider></MemoryRouter>);
  return { ...f, view, cache };
}
it('edits work details with a direct save and no reason or duplicate confirmation', async () => {
  const f = await setup();
  const team = await screen.findByRole('textbox', { name: 'Team' });
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  fireEvent.change(team, { target: { value: 'Support' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByText('Saved.');
  expect(f.state.writes).toHaveLength(1);
  expect(f.state.writes[0]).toMatchObject({ expectedRevision: 1, data: { team: 'Support', title: 'Reviewer', managerId: null } });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/Reason/)).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Team' })).toBeEnabled());
  fireEvent.change(screen.getByRole('textbox', { name: 'Team' }), { target: { value: 'Next edit' } });
  expect(screen.queryByText('Saved.')).not.toBeInTheDocument();
  f.view.unmount(); await f.controller.signOut();
});
it('keeps edits during live revision changes and requires loading the latest before saving', async () => {
  const f = await setup();
  fireEvent.change(await screen.findByRole('textbox', { name: 'Team' }), { target: { value: 'My unsaved team' } });
  f.state.row = { ...f.state.row, team: 'Other tab team', revision: 2 };
  await act(() => f.cache.invalidateQueries({ queryKey: portalKey(f.controller.getSnapshot().session!, 'team') }));
  await screen.findByRole('button', { name: 'Load latest' });
  expect(screen.getByRole('textbox', { name: 'Team' })).toHaveValue('My unsaved team');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Load latest' }));
  expect(screen.getByRole('textbox', { name: 'Team' })).toHaveValue('Other tab team');
  expect(f.state.writes).toHaveLength(0);
  f.view.unmount(); await f.controller.signOut();
});
it('retains cached records on failed reads, recovers in place and hides data after permission removal', async () => {
  const f = await setup(); await screen.findByRole('textbox', { name: 'Team' });
  f.state.readFailure = true;
  await act(() => f.cache.invalidateQueries({ queryKey: portalKey(f.controller.getSnapshot().session!, 'team') }));
  expect(screen.getByText(/Record could not be loaded/)).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Team' })).toHaveValue('Operations');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  f.state.readFailure = false;
  fireEvent.click(screen.getByRole('button', { name: /^Retry$/ }));
  await waitFor(() => expect(screen.queryByText(/Record could not be loaded/)).not.toBeInTheDocument());
  f.state.permitted = false;
  await act(() => f.controller.restore());
  expect(screen.getByText('HR administration access is required.')).toBeVisible();
  expect(screen.queryByRole('textbox', { name: 'Team' })).not.toBeInTheDocument();
  f.view.unmount(); await f.controller.signOut();
});
it('shows required onboarding fields and rejects invalid email without a write', async () => {
  const f = await setup('new', 'onboarding');
  expect(screen.getByRole('button', { name: 'Create record' })).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Full name' }), { target: { value: 'Synthetic hire' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Create record' })).toBeEnabled());
  fireEvent.change(screen.getByRole('textbox', { name: 'Personal email' }), { target: { value: 'bad' } });
  expect(screen.getByText('Enter a valid email address.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Create record' })).toBeDisabled();
  expect(screen.getByText('Ready for setup does not create an account or grant access.')).toBeVisible();
  expect(f.state.writes).toHaveLength(0);
  f.view.unmount(); await f.controller.signOut();
});
it('updates an already mounted table from directory invalidation without navigation', async () => {
  const f = await hrFixture(), cache = f.controller.getSnapshot().cache!;
  const view = render(<MemoryRouter><QueryClientProvider client={cache}><HrTablePage controller={f.controller} kind="employee"/></QueryClientProvider></MemoryRouter>);
  expect(screen.queryByText(/of more than/)).not.toBeInTheDocument();
  await screen.findByText('Operations'); f.state.row.team = 'Updated team';
  await act(() => cache.invalidateQueries({ queryKey: portalKey(f.controller.getSnapshot().session!, 'team') }));
  expect(await screen.findByText('Updated team')).toBeVisible(); expect(screen.queryByText('Operations')).not.toBeInTheDocument();
  view.unmount(); await f.controller.signOut();
});
