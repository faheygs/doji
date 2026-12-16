import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { ModerationAssignment } from '../src/review/ModerationAssignment';
import { moderationAssignmentClient, pendingAssignment } from '../src/review/moderation-assignment-client';
import type { AssignmentIntent } from '../src/review/moderation-assignment-client';
vi.mock('../src/review/moderation-assignment-client', () => ({
  moderationAssignmentClient: vi.fn(),
  pendingAssignment: vi.fn(),
}));
const actor = '10000000-0000-4000-8000-000000000001',
  target = '10000000-0000-4000-8000-000000000002';
const caches: QueryClient[] = [];
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unexpected network');
    }),
  );
});
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function mount(assigned = false, actionable = true) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  const state = {
    session: { realm: 'employee', subject: actor, epoch: 'one' },
    cache,
    operator: { user_id: actor, display_name: 'Synthetic owner' },
  };
  const controller = { getSnapshot: () => state } as unknown as EmployeeSessionController;
  const read = vi.fn(async () => ({
    kind: 'appeal' as const,
    id: actor,
    revision: 1,
    source_version: 'version',
    assigned_to: assigned ? actor : null,
    owner_label: 'Synthetic owner',
    can_assign: actionable,
    can_claim: !assigned,
    can_release: false,
    can_decide: assigned,
    actionable,
    next: null,
    items: [
      { id: actor, label: 'Synthetic owner' },
      { id: target, label: 'Synthetic target' },
    ],
  }));
  const submit = vi.fn(async (input: AssignmentIntent) => {
    void input;
  });
  vi.mocked(moderationAssignmentClient).mockReturnValue({ read, submit });
  const onBusy = vi.fn();
  render(
    <QueryClientProvider client={cache}>
      <ModerationAssignment
        controller={controller}
        kind="appeal"
        id={actor}
        disabled={false}
        onBusy={onBusy}
      />
    </QueryClientProvider>,
  );
  return { submit, onBusy, read };
}
it('validates an empty assignee and fills Assign to me without saving until requested', async () => {
  const f = mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Assign' }));
  expect(screen.getByText('Select an assignee before assigning.')).toBeVisible();
  expect(f.submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  expect(screen.getByRole('combobox', { name: 'Owner' })).toHaveValue('Synthetic owner');
  expect(f.submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
  await waitFor(() => expect(f.submit).toHaveBeenCalledTimes(1));
  expect(f.submit.mock.calls[0]?.[0]).toMatchObject({
    p_target: actor,
    p_revision: 1,
    p_reason: '',
  });
  expect(await screen.findByText('Assignment saved.')).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});
it('asks only for the reason after selecting a new owner and blocks a short reason', async () => {
  const f = mount(true);
  await screen.findByRole('button', { name: 'Reassign' });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Owner' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Synthetic target' }));
  fireEvent.click(screen.getByRole('button', { name: 'Reassign' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Reassign' })).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText(/Reassignment reason/), {
    target: { value: 'Synthetic documented handoff.' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reassign' }));
  await waitFor(() => expect(f.submit).toHaveBeenCalledTimes(1));
  expect(f.submit.mock.calls[0]?.[0]).toMatchObject({
    p_target: target,
    p_reason: 'Synthetic documented handoff.',
  });
});
it('does not permit changing a completed record', async () => {
  const f = mount(true, false);
  await waitFor(() => expect(f.read).toHaveBeenCalled());
  expect(screen.getByRole('combobox', { name: 'Owner' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Reassign' })).not.toBeInTheDocument();
});
it('blocks other record actions when a previous assignment remains uncertain', async () => {
  const f = mount();
  vi.mocked(pendingAssignment).mockReturnValue({
    p_kind: 'suggestion',
    p_id: target,
    p_target: actor,
    p_revision: 1,
    p_source_version: 'v',
    p_request_id: target,
    p_reason: '',
  });
  await screen.findByText(/another record is unconfirmed/);
  expect(screen.getByRole('combobox', { name: 'Owner' })).toBeDisabled();
  expect(f.onBusy).toHaveBeenLastCalledWith(true);
  expect(f.submit).not.toHaveBeenCalled();
});
