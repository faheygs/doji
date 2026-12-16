import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeOperator, EmployeeSessionController } from '@doji/portal-data/employee';
import { safetyRecord } from '@doji/portal-data/safety-record';
import { validSafetyCommand } from '@doji/portal-data/safety-command';
import { safetyFixture, safetyId } from '../../../tests/safety-fixture';
import { DevelopmentRemovalAssignment } from '../src/review/DevelopmentRemovalAssignment';
import { removalAssignmentPage, readRemovalAssignment } from '../src/review/removal-assignment-client';
vi.mock('../src/review/removal-assignment-client', async (original) => ({
  ...(await original<typeof import('../src/review/removal-assignment-client')>()),
  readRemovalAssignment: vi.fn(),
}));
const owner = '99530000-0000-4000-8000-000000000001',
  other = '99530000-0000-4000-8000-000000000002';
const page = {
  id: safetyId,
  revision: 1,
  owner,
  can_assign: true,
  items: [
    { id: owner, label: 'Test owner' },
    { id: other, label: 'Test colleague' },
  ],
  next: null,
};
const actor = {
  user_id: owner,
  display_name: 'Test owner',
  capabilities: { moderation_read: true, moderation_write: true, legal_read: true },
} as EmployeeOperator;
const session = { realm: 'employee', identity: owner, epoch: 1 };
const controller = { getSnapshot: () => ({ session }) } as unknown as EmployeeSessionController;
beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
  vi.mocked(readRemovalAssignment).mockResolvedValue(removalAssignmentPage(page, safetyId));
});
afterEach(() => vi.unstubAllGlobals());
it('validates assignment and escalation shapes without public messages', () => {
  const base = { p_id: safetyId, p_revision: 1, p_command_id: owner };
  expect(
    validSafetyCommand({
      ...base,
      p_input: { action: 'assign', target: other, note: 'Transfer for synthetic review.' },
    }),
  ).toBe(true);
  expect(
    validSafetyCommand({
      ...base,
      p_input: { action: 'assign', note: 'Missing target must fail.' },
    }),
  ).toBe(false);
  expect(
    validSafetyCommand({
      ...base,
      p_input: { action: 'escalate', note: 'Urgent synthetic concern.' },
    }),
  ).toBe(true);
  expect(
    validSafetyCommand({
      ...base,
      p_input: {
        action: 'escalate',
        note: 'Urgent synthetic concern.',
        message: 'Do not send a message.',
      },
    }),
  ).toBe(false);
  expect(() => removalAssignmentPage({ ...page, next: owner }, safetyId)).toThrow();
  expect(() =>
    removalAssignmentPage({ ...page, items: [page.items[0], page.items[0]] }, safetyId),
  ).toThrow();
});
it('selects once, requires a reassignment reason, and does not save before confirmation', async () => {
  const item = safetyRecord(
    { ...safetyFixture(), assigned_to: owner, owner_name: 'Test owner', ownership_enabled: true },
    safetyId,
  );
  const command = {
    busy: false,
    blocked: false,
    uncertain: false,
    message: '',
    submit: vi.fn(async () => true as const),
    refreshed: vi.fn(() => true),
  };
  vi.mocked(readRemovalAssignment).mockResolvedValue({
    ...removalAssignmentPage(page, safetyId),
    revision: item.revision,
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = render(
    <QueryClientProvider client={client}>
      <DevelopmentRemovalAssignment
        controller={controller}
        item={item}
        actor={actor}
        command={command}
        disabled={false}
      />
    </QueryClientProvider>,
  );
  const input = screen.getByRole('combobox', { name: 'Owner' });
  await waitFor(() => expect(input).toBeEnabled());
  const user = userEvent.setup();
  await user.click(input);
  await user.clear(input);
  await user.type(input, 'Test colleague');
  await user.click(await screen.findByRole('option', { name: 'Test colleague' }));
  expect(command.submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save owner' }));
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByRole('button', { name: 'Reassign' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Reassignment reason/), {
    target: { value: 'Transfer to the next reviewer for follow-up.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Reassign' }));
  await waitFor(() =>
    expect(command.submit).toHaveBeenCalledWith(item, {
      action: 'assign',
      target: other,
      note: 'Transfer to the next reviewer for follow-up.',
    }),
  );
  view.unmount();
  client.clear();
});
