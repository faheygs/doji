import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createEmployeeSession } from '@doji/portal-data/employee';
import { employeeDirectory } from '@doji/portal-data/employee-team';
import { teamActor, teamFixture } from '../../../../tests/team-fixture';
import { EmployeeGroupEditor } from './EmployeeGroupEditor';

afterEach(cleanup);
it('retries the failed exact-member read without saving or losing the group', async () => {
  let missing = true;
  const controller = createEmployeeSession({ independentEmployeeIdentity: true, employeeAccessEnabled: true }, {
    origin: 'https://admin-staging.dojipro.com', upstream: async (url, init) => {
      if (url.endsWith('/api/session')) return Response.json({ signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43),
        operator: { user_id: teamActor, capabilities: { operator_manage: true } } });
      if (url.endsWith('/auth/logout')) return Response.json({ signedOut: true });
      const call = JSON.parse(String(init?.body)) as { name: string; args: { p_ids: string[] | null } };
      expect(call.name).toBe('employee_access_directory_v2');
      if (call.args.p_ids?.length && missing) return Response.json({}, { status: 503 });
      return Response.json({ items: call.args.p_ids?.length ? teamFixture().items : [], hasMore: false });
    },
  });
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await controller.restore();
  const submit = vi.fn();
  render(<QueryClientProvider client={cache}><EmployeeGroupEditor
    group={{ id: teamActor, name: 'Reviewers', revision: 1, members: [teamActor] }}
    employees={[]} controller={controller} blocked={false} submit={submit} />
  </QueryClientProvider>);
  await screen.findByText('Employees could not be loaded.');
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  missing = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  const person = employeeDirectory(teamFixture())[0]!;
  await screen.findByRole('menuitemcheckbox', { name: new RegExp(person.name) });
  expect(screen.getByRole('textbox', { name: 'Group name' })).toHaveValue('Reviewers');
  fireEvent.click(screen.getByRole('menuitemcheckbox', { name: new RegExp(person.name) }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove selected members' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled());
  expect(submit).not.toHaveBeenCalled();
  cleanup(); cache.clear(); await controller.signOut();
});
