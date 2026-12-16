import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { EmployeeOperator } from '@doji/portal-data/employee';
import { ideaRecord, type IdeaRecord } from '@doji/portal-data/idea-record';
import { safetyRecord } from '@doji/portal-data/safety-record';
import { ideaActor, ideaFixture, ideaId } from '../../../tests/idea-fixture';
import { safetyFixture, safetyId } from '../../../tests/safety-fixture';
import { DevelopmentIdeaActions, ideaChoices } from '../src/review/DevelopmentIdeaActions';
import { DevelopmentRemovalActions, removalChoices } from '../src/review/DevelopmentRemovalActions';
import { DevelopmentRemovalOwner } from '../src/review/DevelopmentRemovalOwner';

const actor = {
  user_id: ideaActor,
  display_name: 'Test reviewer',
  capabilities: {
    operations_read: true,
    operator_manage: true,
    moderation_read: true,
    moderation_write: true,
    legal_read: true,
  },
} as EmployeeOperator;
function idea(): IdeaRecord {
  return {
    idea: ideaRecord(ideaFixture(), ideaId),
    owner: {
      revision: 1,
      assignedTo: ideaActor,
      label: 'Test reviewer',
      canClaim: false,
      canRelease: false,
      canAssign: false,
      canDecide: true,
      actionable: true,
    },
  } as IdeaRecord;
}
const safety = () =>
  safetyRecord({ ...safetyFixture(), state: 'reviewing', assigned_to: ideaActor }, safetyId);
const command = () => ({
  busy: false,
  uncertain: false,
  blocked: false,
  message: '',
  completed: 0,
  submit: vi.fn(async () => true as const),
  refreshed: vi.fn(() => true),
});
beforeEach(() =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  ),
);
afterEach(() => vi.unstubAllGlobals());

it('permits only the owner to decide a supported submitted Doji', () => {
  const data = idea();
  expect(ideaChoices(data, actor)).toEqual(['approved', 'rejected']);
  expect(ideaChoices({ ...data, owner: { ...data.owner, assignedTo: null } }, actor)).toEqual([]);
  expect(ideaChoices(data, { ...actor, user_id: safetyId })).toEqual([]);
  expect(ideaChoices({ ...data, idea: { ...data.idea, supported: false } }, actor)).toEqual([
    'rejected',
  ]);
  expect(
    ideaChoices({ ...data, idea: { ...data.idea, blocked: 'Already scheduled' } }, actor),
  ).toEqual([]);
});
it('never offers reopening or another decision on a completed submission', () => {
  const data = idea();
  for (const status of ['approved', 'rejected'] as const) {
    expect(
      ideaChoices(
        { ...data, idea: { ...data.idea, status, actions: ['pending', 'approved', 'rejected'] } },
        actor,
      ),
    ).toEqual([]);
  }
  expect(
    ideaChoices(
      { ...data, idea: { ...data.idea, actions: ['pending', 'approved', 'rejected'] } },
      actor,
    ),
  ).toEqual(['approved', 'rejected']);
});
it('gates removal actions by assignment, state, linked content and permission', () => {
  const item = safety();
  expect(removalChoices({ ...item, assignedTo: null }, actor)).toEqual([]);
  expect(removalChoices({ ...item, state: 'received' }, actor)).toEqual(['reviewing']);
  expect(removalChoices({ ...item, state: 'needs_information' }, actor)).toEqual(['reviewing']);
  expect(
    removalChoices({ ...item, state: 'needs_information', repliesEnabled: true }, actor),
  ).toEqual([]);
  expect(removalChoices({ ...item, state: 'reviewing', repliesEnabled: true }, actor)).toEqual([
    'needs_information',
    'not_actionable',
  ]);
  expect(removalChoices(item, actor)).toEqual(['needs_information', 'not_actionable']);
  expect(removalChoices({ ...item, reportId: ideaId }, actor)).toContain('removed');
  expect(
    removalChoices({ ...item, state: 'not_actionable', closedAt: '2026-12-05T20:00:00Z' }, actor),
  ).toEqual(['reopen']);
  expect(
    removalChoices(
      { ...item, queue: 'restricted_safety' },
      { ...actor, capabilities: { ...actor.capabilities, legal_read: false } },
    ),
  ).toEqual([]);
});
it('shows an empty-assignee error and fills self without saving until Assign', async () => {
  const item = { ...safety(), assignedTo: null },
    write = command();
  render(<DevelopmentRemovalOwner item={item} actor={actor} command={write} disabled={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
  expect(screen.getByText('Select an assignee before assigning.')).toBeVisible();
  expect(write.submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  expect(write.submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
  expect(write.submit).toHaveBeenCalledWith(item, {
    action: 'claim',
    note: 'Self-assigned for removal request review.',
  });
});
it('offers only documented escalation while waiting, without a requester response field', async () => {
  const item = {
    ...safety(),
    state: 'needs_information',
    repliesEnabled: true,
    ownershipEnabled: true,
  };
  expect(removalChoices(item, actor)).toEqual(['escalate']);
  expect(removalChoices({ ...item, escalatedAt: '2026-12-13T12:00:00Z' }, actor)).toEqual([]);
  expect(removalChoices(item, { ...actor, user_id: safetyId })).toEqual([]);
  const write = command();
  render(
    <DevelopmentRemovalActions
      item={item}
      actor={actor}
      command={write}
      refresh={async () => item}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Urgent escalation' }));
  expect(screen.queryByLabelText(/Response to requester/)).toBeNull();
  fireEvent.change(screen.getByLabelText(/Escalation reason/), {
    target: { value: 'Urgent safety review is required while awaiting the reply.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Urgent escalation' }));
  await waitFor(() =>
    expect(write.submit).toHaveBeenCalledWith(item, {
      action: 'escalate',
      note: 'Urgent safety review is required while awaiting the reply.',
    }),
  );
});
it('validates the member response before submitting an idea decision', async () => {
  const data = idea(),
    write = command(),
    refresh = vi.fn(async () => data);
  render(
    <DevelopmentIdeaActions
      data={data}
      actor={actor}
      command={write}
      refresh={refresh}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Reject Doji' }));
  const confirm = screen.getByRole('button', { name: 'Reject Doji' });
  expect(confirm).toBeDisabled();
  for (const value of ['       ', 'short', 'x'.repeat(1001)]) {
    fireEvent.change(screen.getByLabelText(/Response to member/), { target: { value } });
    expect(confirm).toBeDisabled();
  }
  expect(refresh).not.toHaveBeenCalled();
  expect(write.submit).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText(/Response to member/), {
    target: { value: 'Please use a more focused prompt.' },
  });
  expect(confirm).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Reject Doji' }));
  await waitFor(() =>
    expect(write.submit).toHaveBeenCalledWith({
      id: ideaId,
      action: 'rejected',
      version: data.idea.version,
      revision: 1,
      reason: 'Please use a more focused prompt.',
    }),
  );
});
it('retains the response and sends no decision when the current-record check fails', async () => {
  const data = idea(),
    write = command();
  const refresh = vi
    .fn<() => Promise<IdeaRecord>>()
    .mockRejectedValueOnce(new Error('Synthetic read failure'))
    .mockResolvedValue(data);
  render(
    <DevelopmentIdeaActions
      data={data}
      actor={actor}
      command={write}
      refresh={refresh}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Accept Doji' }));
  fireEvent.change(screen.getByLabelText(/Response to member/), {
    target: { value: 'A suitable and accessible prompt.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Accept Doji' }));
  await screen.findByText(
    'Could not verify the current record. Your response is saved here; try again.',
  );
  expect(write.submit).not.toHaveBeenCalled();
  expect(screen.getByLabelText(/Response to member/)).toHaveValue(
    'A suitable and accessible prompt.',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Accept Doji' }));
  await waitFor(() => expect(write.submit).toHaveBeenCalledTimes(1));
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(fetch).not.toHaveBeenCalled();
});
it('does not submit an idea decision after ownership changes during preflight', async () => {
  const data = idea(),
    write = command();
  render(
    <DevelopmentIdeaActions
      data={data}
      actor={actor}
      command={write}
      refresh={async () => ({ ...data, owner: { ...data.owner, assignedTo: safetyId } })}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Accept Doji' }));
  expect(screen.getByText(/does not schedule or publish/)).toBeVisible();
  fireEvent.change(screen.getByLabelText(/Response to member/), {
    target: { value: 'A suitable and accessible prompt.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Accept Doji' }));
  await screen.findByText('This record changed. Cancel and review its current details.');
  expect(write.submit).not.toHaveBeenCalled();
});
it('keeps only the identical retry available after an uncertain decision and changed ownership', async () => {
  const data = idea(),
    write = command(),
    refresh = vi.fn(async () => data);
  const view = render(
    <DevelopmentIdeaActions
      data={data}
      actor={actor}
      command={write}
      refresh={refresh}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Accept Doji' }));
  view.rerender(
    <DevelopmentIdeaActions
      data={{ ...data, owner: { ...data.owner, assignedTo: safetyId } }}
      actor={actor}
      command={{ ...write, uncertain: true }}
      refresh={refresh}
      disabled
    />,
  );
  expect(screen.getByLabelText(/Response to member/)).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Retry identical action' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry identical action' }));
  await waitFor(() => expect(write.submit).toHaveBeenCalledWith());
  expect(write.submit).toHaveBeenCalledTimes(1);
  expect(refresh).not.toHaveBeenCalled();
});
it('keeps a removal retry independent of changed ownership and dialog draft', async () => {
  const item = safety(),
    write = command(),
    refresh = vi.fn(async () => item);
  const view = render(
    <DevelopmentRemovalActions
      item={item}
      actor={actor}
      command={write}
      refresh={refresh}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Request information' }));
  view.rerender(
    <DevelopmentRemovalActions
      item={{ ...item, revision: item.revision + 1, assignedTo: safetyId, canWrite: false }}
      actor={actor}
      command={{ ...write, uncertain: true }}
      refresh={refresh}
      disabled
    />,
  );
  expect(screen.getByLabelText(/Information requested/)).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry identical action' }));
  await waitFor(() => expect(write.submit).toHaveBeenCalledWith());
  expect(write.submit).toHaveBeenCalledTimes(1);
  expect(refresh).not.toHaveBeenCalled();
});
it('requires both existing-contract fields for requesting information and sends no removal verification', async () => {
  const item = safety(),
    write = command();
  render(
    <DevelopmentRemovalActions
      item={item}
      actor={actor}
      command={write}
      refresh={async () => item}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Request information' }));
  fireEvent.click(screen.getByRole('button', { name: 'Request information' }));
  expect(screen.getByRole('button', { name: 'Request information' })).toBeDisabled();
  expect(write.submit).not.toHaveBeenCalled();
  expect(screen.queryByLabelText(/Access revocation/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Internal review note/), {
    target: { value: 'The exact content location is missing.' },
  });
  fireEvent.change(screen.getByLabelText(/Information requested/), {
    target: { value: 'Please provide the exact content link.' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Request information' }));
  await waitFor(() =>
    expect(write.submit).toHaveBeenCalledWith(item, {
      action: 'needs_information',
      note: 'The exact content location is missing.',
      message: 'Please provide the exact content link.',
    }),
  );
});
it('shows resume rather than ordinary closing or repeated requests while waiting', () => {
  const item = { ...safety(), state: 'needs_information' };
  render(
    <DevelopmentRemovalActions
      item={item}
      actor={actor}
      command={command()}
      refresh={async () => item}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  expect(screen.getByRole('menuitem', { name: 'Resume review' })).toBeVisible();
  expect(screen.queryByRole('menuitem', { name: 'Close without removal' })).not.toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: 'Request information' })).not.toBeInTheDocument();
});
it('keeps removal verification specific to completed removal', () => {
  const item = {
    ...safety(),
    reportId: ideaId,
    request: { ...safety().request, detail: 'nonconsensual_intimate_images' },
  };
  render(
    <DevelopmentRemovalActions
      item={item}
      actor={actor}
      command={command()}
      refresh={async () => item}
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Record completed removal' }));
  expect(screen.getByLabelText(/Access revocation verification/)).toBeVisible();
  expect(screen.getByLabelText(/Identical-copy review/)).toBeVisible();
  const submit = screen.getByRole('button', { name: 'Record completed removal' });
  expect(submit).toBeDisabled();
  for (const label of [
    /Internal review note/,
    /Response to requester/,
    /Access revocation verification/,
  ]) {
    fireEvent.change(screen.getByLabelText(label), {
      target: { value: 'Verified synthetic evidence and access checks.' },
    });
  }
  expect(submit).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Identical-copy review/), {
    target: { value: 'Verified identical copies for this synthetic fixture.' },
  });
  expect(submit).toBeEnabled();
  fireEvent.change(screen.getByLabelText(/Internal review note/), { target: { value: '   ' } });
  expect(submit).toBeDisabled();
});
