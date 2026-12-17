import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render as renderView, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { EmployeeAccessEditor } from './EmployeeAccessEditor';
import { EmployeeGroupEditor } from './EmployeeGroupEditor';
import { pendingAccess } from './pendingAccess';
import { useAccessSave } from './useAccessSave';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { createEmployeeSession } from '@doji/portal-data/employee';
import { employeeDirectory } from '@doji/portal-data/employee-team';
import { teamFixture, teamActor } from '../../../../tests/team-fixture';
const employee = employeeDirectory(teamFixture())[0]!;
const render = (view: ReactNode) => renderView(view, { wrapper: ({ children }) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider> });
const removeMember = () => { fireEvent.click(screen.getByRole('menuitemcheckbox', { name: new RegExp(employee.name) })); fireEvent.click(screen.getByRole('button', { name: 'Remove selected members' })); };
afterEach(cleanup);
function DirectGroupSave({ controller, saved }: { controller: EmployeeSessionController; saved(): Promise<void> }) {
  const group = useAccessSave(controller, saved);
  return <><button disabled={group.busy} onClick={() => void group.save({ action: 'create-group', target: employee.id, expectedRevision: null, name: 'Reviewers', members: [] })}>Create group</button>
    {group.retry && <button disabled={group.busy} onClick={() => void group.save()}>Retry save</button>}{group.error}</>;
}
it('saves groups directly without a reason and retains the exact request for an explicit retry', async () => {
  const calls: Record<string, unknown>[] = [];
  const controller = createEmployeeSession({ independentEmployeeIdentity: true, employeeAccessEnabled: true }, {
    origin: 'https://admin-staging.dojipro.com', upstream: async (url, init) => {
      if (url.endsWith('/api/session')) return Response.json({ signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43), operator: { user_id: teamActor, capabilities: { operator_manage: true } } });
      if (url.endsWith('/auth/logout')) return Response.json({ signedOut: true });
      const command = JSON.parse(String(init?.body)) as { args: { p_input: Record<string, unknown> } };
      calls.push(command.args.p_input);
      if (calls.length === 1) return Response.json({ error: 'Unknown result' }, { status: 503 });
      return Response.json({ ...command.args.p_input, replayed: true, after: { members: [] } });
    },
  });
  await controller.restore(); const saved = vi.fn(async () => {});
  render(<DirectGroupSave controller={controller} saved={saved} />);
  fireEvent.click(screen.getByRole('button', { name: 'Create group' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Retry save' })).toBeEnabled());
  expect(calls[0]?.reason).toBe(''); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Reason')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  expect(calls).toHaveLength(2); expect(calls[1]).toEqual(calls[0]);
  expect(pendingAccess(controller)).toBeUndefined(); cleanup(); await controller.signOut();
});
it('removes omitted access, does not silently overwrite newer access, and retains the explicit selection', () => {
  const submit = vi.fn();
  const view = render(<EmployeeAccessEditor employee={employee} blocked={false} submit={submit} />);
  expect(screen.getByRole('button', { name: 'Update access' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: /^Operations/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /^Moderation reviewer/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Update access' }));
  expect(submit.mock.calls[0]?.[0]).toMatchObject({ action: 'replace', roles: ['moderator'], expectedVersion: employee.changedAt });
  view.rerender(<EmployeeAccessEditor employee={{ ...employee, changedAt: '2026-12-16T10:00:00Z' }} blocked={false} submit={submit} />);
  expect(screen.getByRole('button', { name: 'Update access' })).toBeDisabled();
  expect(screen.getByRole('checkbox', { name: /^Moderation reviewer/ })).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Reload selection' }));
  expect(screen.getByRole('checkbox', { name: /^Operations/ })).toBeChecked();
});
it('group replacement sends membership, not roles or provider settings', () => {
  const submit = vi.fn();
  render(<EmployeeGroupEditor group={{ id: teamActor, name: 'Test group', revision: 1, members: [employee.id] }} employees={[employee]} blocked={false} submit={submit} />);
  expect(screen.getByText('Members (1)')).toBeVisible();
  removeMember();
  expect(screen.getByText('Members (0)')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(submit.mock.calls[0]?.[0]).toEqual({ action: 'replace-members', target: teamActor, name: 'Test group', expectedRevision: 1, members: [] });
});
it('adds a named member once, shows the count, and cancels unsaved changes', () => {
  const submit = vi.fn();
  render(<EmployeeGroupEditor group={{ id: teamActor, name: 'Test group', revision: 1, members: [] }} employees={[employee]} blocked={false} submit={submit} />);
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Search employees' }), { target: { value: employee.email } });
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: new RegExp(employee.name) }));
  fireEvent.click(screen.getByRole('button', { name: 'Add selected employees' }));
  expect(screen.getByText('Members (1)')).toBeVisible();
  expect(screen.getByRole('menu', { name: 'Members (1)' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  expect(submit.mock.calls[0]?.[0]).toMatchObject({ members: [employee.id], expectedRevision: 1 });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByText('Members (0)')).toBeVisible();
});
it('blocks replacing partial membership and preserves a stale draft', () => {
  const group = { id: teamActor, name: 'Test group', revision: 1, members: [employee.id] };
  const view = render(<EmployeeGroupEditor group={group} employees={[]} blocked={false} submit={() => {}} />);
  expect(screen.getByRole('textbox', { name: 'Search employees' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Remove selected members' })).toBeDisabled();
  view.rerender(<EmployeeGroupEditor group={group} employees={[employee]} blocked={false} submit={() => {}} />);
  removeMember();
  view.rerender(<EmployeeGroupEditor group={{ ...group, revision: 2 }} employees={[employee]} blocked={false} submit={() => {}} />);
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  expect(screen.getByText('Members (0)')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Reload selection' }));
  expect(screen.getByText('Members (1)')).toBeVisible();
});
function DirectAccessSave({ controller, saved }: { controller: EmployeeSessionController; saved(): Promise<void> }) {
  const access = useAccessSave(controller, saved);
  return <><EmployeeAccessEditor employee={employee} blocked={access.busy || access.retry} busy={access.busy} submit={draft => { void access.save(draft); }} />
    {access.retry && <button disabled={access.busy} onClick={() => void access.save()}>Retry save</button>}{access.error}</>;
}
it('saves access directly without a reason and offers only identical retry after an unknown outcome', async () => {
  const calls: Record<string, unknown>[] = [];
  const controller = createEmployeeSession({ independentEmployeeIdentity: true, employeeAccessEnabled: true }, {
    origin: 'https://admin-staging.dojipro.com', upstream: async (url, init) => {
      if (url.endsWith('/api/session')) return Response.json({ signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43), operator: { user_id: teamActor, capabilities: { operator_manage: true } } });
      if (url.endsWith('/auth/logout')) return Response.json({ signedOut: true });
      const command = JSON.parse(String(init?.body)) as { args: { p_input: Record<string, unknown> } };
      calls.push(command.args.p_input);
      if (calls.length === 1) return Response.json({ error: 'Unknown result' }, { status: 503 });
      return Response.json({ ...command.args.p_input, replayed: true, after: { roles: [] } });
    },
  });
  await controller.restore();
  const saved = vi.fn(async () => {});
  render(<DirectAccessSave controller={controller} saved={saved} />);
  fireEvent.click(screen.getByRole('checkbox', { name: /^Operations/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Update access' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Retry save' })).toBeEnabled());
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Reason' })).not.toBeInTheDocument();
  expect(calls[0]?.reason).toBe('');
  expect(pendingAccess(controller)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  expect(calls).toHaveLength(2); expect(calls[1]).toEqual(calls[0]);
  expect(pendingAccess(controller)).toBeUndefined();
  cleanup(); await controller.signOut();
});
