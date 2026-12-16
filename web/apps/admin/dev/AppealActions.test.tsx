import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { ModerationInput } from '@doji/portal-data/moderation-command';
import { appealRecord, type ModerationRecord } from '@doji/portal-data/moderation-record';
import {
  appealFixture,
  appealOwner,
  appealId,
  moderatorId,
} from '../../../tests/moderation-fixture';
import { AppealActions } from '../src/review/AppealActions';
vi.mock('../src/review/ModerationAssignment', () => ({
  ModerationAssignment: ({
    disabled,
    onBusy,
  }: {
    disabled: boolean;
    onBusy(value: boolean): void;
  }) => (
    <button disabled={disabled} onClick={() => onBusy(true)}>
      Assign to me
    </button>
  ),
}));

const caches: QueryClient[] = [];
afterEach(() => {
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});
function mount(
  options: { assigned?: boolean; completed?: boolean; override?: boolean; fail?: boolean } = {},
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
  const fixture = appealFixture();
  const appeal = appealRecord(
    {
      ...fixture,
      appeal: { ...fixture.appeal, status: options.completed ? 'upheld' : 'pending' },
      review_eligibility: {
        ...fixture.review_eligibility,
        super_admin_override_required: !!options.override,
      },
    },
    appealId,
  );
  const item: ModerationRecord = {
    appeal,
    report: appeal.report,
    restricted: false,
    owner: {
      ...appealOwner(),
      assigned_to: options.assigned === false ? null : moderatorId,
      can_claim: options.assigned === false,
    },
  };
  const state = {
    session: { realm: 'employee', subject: moderatorId, epoch: 'one' },
    cache: new QueryClient(),
    operator: {
      user_id: moderatorId,
      capabilities: { moderation_write: true, moderation_read: true },
    },
  };
  caches.push(state.cache);
  const moderate = vi.fn(async (input: ModerationInput) => {
    void input;
    if (options.fail) throw Error('Lost response');
    return {};
  });
  const controller = { getSnapshot: () => state, moderate } as unknown as EmployeeSessionController;
  const refresh = vi.fn(async () => item);
  const view = render(
    <AppealActions
      controller={controller}
      item={item}
      refreshing={false}
      refresh={refresh}
    />,
  );
  return { item, moderate, controller, refresh, ...view };
}
it.each(['uphold', 'reverse'] as const)(
  'requires a reason and submits the exact %s appeal command',
  async (action) => {
    const { moderate } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    fireEvent.click(
      screen.getByRole('menuitem', {
        name: action === 'uphold' ? 'Uphold original decision' : 'Reverse original decision',
      }),
    );
    const confirm = screen.getByRole('button', { name: /Confirm/ });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Review reason' }), {
      target: { value: 'Synthetic reason for this appeal outcome.' },
    });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(moderate).toHaveBeenCalledTimes(1));
    expect(moderate.mock.calls[0]?.[0]).toMatchObject({
      kind: 'appeal',
      id: appealId,
      action,
      reason: 'Synthetic reason for this appeal outcome.',
    });
    expect(fetch).not.toHaveBeenCalled();
  },
);
it('offers assignment without inheriting the report owner or permitting release', () => {
  mount({ assigned: false });
  expect(screen.getByRole('button', { name: 'Assign to me' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Actions' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Release assignment' })).not.toBeInTheDocument();
});
it('offers no new decisions on a completed appeal', () => {
  mount({ completed: true });
  expect(screen.queryByRole('button', { name: 'Actions' })).not.toBeInTheDocument();
});
it('requires acknowledgement of the independent-review override', () => {
  mount({ override: true });
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Uphold original decision' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Review reason' }), {
    target: { value: 'Synthetic independent review reason.' },
  });
  expect(screen.getByRole('button', { name: 'Confirm uphold' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('button', { name: 'Confirm uphold' })).toBeEnabled();
});
it('retains the same payload and key for an explicit uncertain retry', async () => {
  const { moderate } = mount({ fail: true });
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Reverse original decision' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Review reason' }), {
    target: { value: 'Synthetic reason for reversing this appeal.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm reversal' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Retry same action' }));
  await waitFor(() => expect(moderate).toHaveBeenCalledTimes(2));
  expect(moderate.mock.calls[1]?.[0]).toEqual(moderate.mock.calls[0]?.[0]);
});
it('recovers an unconfirmed action after leaving and reopening the appeal in the same session', async () => {
  const { moderate, controller, item, refresh, unmount } = mount({ fail: true });
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Reverse original decision' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Review reason' }), {
    target: { value: 'Synthetic reason retained across navigation.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm reversal' }));
  await screen.findByRole('button', { name: 'Retry same action' });
  const original = moderate.mock.calls[0]![0];
  unmount();
  moderate.mockResolvedValueOnce({});
  render(
    <AppealActions
      controller={controller}
      item={item}
      refreshing={false}
      refresh={refresh}
    />,
  );
  expect(screen.getByRole('button', { name: 'Actions' })).toBeDisabled();
  expect(moderate).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Retry same action' }));
  await waitFor(() => expect(moderate).toHaveBeenCalledTimes(2));
  expect(moderate.mock.calls[1]![0]).toEqual(original);
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Retry same action' })).not.toBeInTheDocument(),
  );
});
it('blocks a draft when ownership changes and does not submit a stale decision', () => {
  const { item, controller, refresh, moderate, rerender } = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Uphold original decision' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Review reason' }), {
    target: { value: 'Synthetic reason before ownership changed.' },
  });
  rerender(
    <AppealActions
      controller={controller}
      item={{
        ...item,
        owner: {
          ...item.owner!,
          revision: 2,
          assigned_to: '10000000-0000-4000-8000-000000000002',
          can_decide: false,
        },
      }}
      refreshing={false}
      refresh={refresh}
    />,
  );
  expect(screen.getByText(/The appeal changed/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Confirm uphold' })).toBeDisabled();
  expect(moderate).not.toHaveBeenCalled();
});
it('pauses appeal decisions while an assignment is unresolved', () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  expect(screen.getByRole('button', { name: 'Actions' })).toBeDisabled();
});
