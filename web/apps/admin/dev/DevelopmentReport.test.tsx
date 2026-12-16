import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { invalidatePortalAreas } from '@doji/portal-data';
import type { EmployeeSessionController, EmployeeSessionState } from '@doji/portal-data/employee';
import { readModerationRecord, reportRecord } from '@doji/portal-data/moderation-record';
import { reportFixture, reportId, moderatorId } from '../../../tests/moderation-fixture';
import type { ReportInformation } from '../../../../contracts/reportConversation';
import { employeeWorkflowRequest } from '../src/review/employee-workflow';
import { DevelopmentReport } from '../src/review/DevelopmentReport';
import { attachEmployeeReconciliation } from '../src/connected/employee-reconciliation';
import type { RecoveryIntent } from '@doji/portal-data/decision-recovery';

vi.mock('../src/review/employee-workflow', () => ({ employeeWorkflowRequest: vi.fn() }));
vi.mock('@doji/portal-data/moderation-record', async (original) => ({
  ...(await original<object>()),
  readModerationRecord: vi.fn(),
}));
const caches: QueryClient[] = [];
const otherReviewer = '99010000-0000-4000-8000-000000000099';
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => {
      throw Error('Unmocked external request');
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  caches.splice(0).forEach((cache) => cache.clear());
  vi.unstubAllGlobals();
});

function fixture(
  assigned = true,
  restrictedReviewer = false,
  systemFlagged = false,
  decisionRecovery?: EmployeeSessionController['decisionRecovery'],
) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  const state: EmployeeSessionState = {
    phase: 'ready',
    busy: false,
    message: '',
    cache,
    operator: {
      user_id: moderatorId,
      display_name: 'Synthetic moderator',
      capabilities: {
        moderation_read: true,
        moderation_write: true,
        legal_read: restrictedReviewer,
        restricted_review: restrictedReviewer,
      },
    },
    session: { realm: 'employee', subject: moderatorId, epoch: '1' },
  };
  const controller = {
    getSnapshot: () => state,
    subscribe: () => () => {},
    isFresh: () => true,
    moderate: vi.fn(),
    ...(decisionRecovery ? { decisionRecovery } : {}),
    restore: vi.fn().mockResolvedValue(undefined),
  } as unknown as EmployeeSessionController;
  const raw = reportFixture();
  const report = reportRecord(
    {
      ...raw,
      reporter: { id: reportId, display_name: 'Synthetic reporter' },
      created_at: '2026-11-23T18:00:00Z',
      triage_state: { ...raw.triage_state, assigned_to: assigned ? moderatorId : null },
      assigned_to: assigned ? moderatorId : null,
      ...(systemFlagged
        ? {
            report_source_contract: 1,
            report_source: 'system_flagged',
            reporter: null,
            target_kind: 'account',
            system_observation: {
              rule: 'comment_rate_rule',
              post_id: reportId,
              total_episodes: 1,
              episodes: [
                {
                  id: reportId,
                  reason: 'duplicate',
                  started_at: '2026-12-08T12:00:00Z',
                  pause_until: '2026-12-08T12:05:00Z',
                  evidence: {
                    attemptedBody: 'Synthetic blocked attempt',
                    replyTarget: null,
                    recentComments: [],
                  },
                },
              ],
            },
          }
        : {}),
    },
    reportId,
  );
  vi.mocked(readModerationRecord).mockResolvedValue({
    report,
    appeal: null,
    owner: null,
    restricted: false,
  });
  let rows: ReportInformation[] = [];
  let waiting: string | null = null;
  let escalation: { id: string; reason: string; created_at: string } | null = null;
  const writes: unknown[] = [];
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_route, body) => {
    const rpc = body as { name: string; args: Record<string, string> };
    if (rpc.name === 'admin_report_user_history_v2')
      return {
        contract_version: 2,
        report_id: reportId,
        subject_id: report.subject?.id ?? reportId,
        kind: rpc.args.p_kind,
        items: [],
      };
    if (rpc.name === 'admin_report_assignment_v1')
      return {
        report_id: reportId,
        assigned_to: assigned ? moderatorId : null,
        updated_at: '2026-11-23T18:00:00Z',
        can_assign: true,
        items: [
          { id: moderatorId, label: 'Synthetic moderator' },
          { id: otherReviewer, label: 'Other synthetic reviewer' },
        ],
      };
    if (rpc.name === 'admin_assign_report_v1') {
      writes.push(body);
      return {
        request_id: rpc.args.p_command_id,
        report_id: reportId,
        assigned_to: rpc.args.p_target,
        replayed: false,
      };
    }
    if (rpc.name === 'admin_report_conversation_v1')
      return {
        contract_version: 1,
        report_id: reportId,
        waiting_request_id: waiting,
        escalation,
        items: rows,
      };
    if (rpc.name === 'admin_escalate_report_workflow_v1') {
      writes.push(body);
      escalation = {
        id: rpc.args.p_command_id!,
        reason: rpc.args.p_reason!,
        created_at: '2026-11-23T19:00:30Z',
      };
      return { request_id: escalation.id, report_id: reportId, replayed: false };
    }
    if (rpc.name !== 'admin_request_report_information_v1') throw Error('Unexpected command');
    writes.push(body);
    waiting = rpc.args.p_request_id!;
    rows = [
      {
        id: waiting,
        report_id: reportId,
        question: rpc.args.p_question!,
        created_at: '2026-11-23T19:00:00Z',
        response: null,
        responded_at: null,
      },
    ];
    return { request_id: waiting, report_id: reportId, replayed: false };
  });
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter>
        <DevelopmentReport controller={controller} id={reportId} back="/moderation/reports" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return {
    controller,
    report,
    writes,
    cache,
    state,
    reply: () => {
      rows = rows.map((row) => ({
        ...row,
        response: 'Synthetic reply received live.',
        responded_at: '2026-11-23T19:01:00Z',
      }));
      waiting = null;
    },
  };
}

it('requests through the designed dialog, then updates the mounted record on authorized invalidation', async () => {
  const f = fixture();
  const actions = await screen.findByRole('button', { name: 'Actions' });
  await waitFor(() => expect(actions).toBeEnabled());
  fireEvent.click(actions);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Request information' }));
  const dialog = await screen.findByRole('dialog', { name: 'Request information' });
  const submit = within(dialog).getByRole('button', { name: 'Request information' });
  expect(submit).toBeDisabled();
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Information requested/ }), {
    target: { value: 'Please provide the synthetic test context.' },
  });
  expect(submit).toBeEnabled();
  expect(within(dialog).queryByLabelText(/Decision reason/)).not.toBeInTheDocument();
  fireEvent.click(submit);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await screen.findByText('Awaiting response');
  expect(f.writes).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  expect(screen.queryByRole('menuitem', { name: 'Request information' })).not.toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Escalate review' })).toBeEnabled();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Escalate review' }));
  const escalation = screen.getByRole('dialog', { name: 'Escalate review' });
  expect(within(escalation).getByRole('button', { name: 'Escalate review' })).toBeDisabled();
  expect(within(escalation).getByText(/owner, access and content visibility stay/)).toBeVisible();
  fireEvent.click(within(escalation).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  f.reply();
  await act(async () => {
    await invalidatePortalAreas(f.cache, f.state.session!, ['work', 'safety', 'audit']);
  });
  expect(await screen.findByText('Synthetic reply received live.')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Complaint' })).toBeVisible();
  expect(screen.queryByRole('tab', { name: 'Evidence' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Activity' }));
  expect(screen.getByText('Reporter responded')).toBeVisible();
  expect(screen.getByText('Synthetic reply received live.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Open Review' }));
  expect(screen.getByText('Synthetic reply received live.')).toBeVisible();
  expect(screen.queryByRole('tab', { name: 'User history' })).not.toBeInTheDocument();
  expect(employeeWorkflowRequest).not.toHaveBeenCalledWith(
    f.controller,
    expect.objectContaining({ name: 'admin_report_user_history_v2' }),
    expect.any(Function),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Related cases' }));
  expect(await screen.findByText('No other cases found for this account.')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Complaint' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Actions' })).toBeEnabled();
  expect(screen.getByRole('status')).toHaveTextContent('In progress');
  const casePanel = screen.getByRole('complementary', { name: 'Case details' });
  expect(within(casePanel).getByRole('combobox', { name: 'Owner' })).toBeVisible();
  expect(within(casePanel).getByRole('button', { name: 'Actions' })).toBeVisible();
  expect(within(casePanel).getByRole('heading', { level: 1 })).toBeVisible();
  expect(within(casePanel).getByText('Report ID')).toBeVisible();
  expect(within(casePanel).getByText('Reported category')).toBeVisible();
  expect(within(casePanel).queryByRole('link', { name: 'Back' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back' })).toBeVisible();
  expect(
    within(screen.getByRole('region', { name: 'Related cases' })).queryByRole('combobox', {
      name: 'Owner',
    }),
  ).not.toBeInTheDocument();
  expect(f.writes).toHaveLength(1);
});
it('keeps only the documented restricted safety exception available to eligible owners while waiting', async () => {
  const f = fixture(true, true);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Actions' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Request information' }));
  const dialog = screen.getByRole('dialog', { name: 'Request information' });
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Information requested/ }), {
    target: { value: 'Please clarify the synthetic reported content.' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Request information' }));
  await screen.findByText('Awaiting response');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  expect(screen.queryByRole('menuitem', { name: 'Request information' })).not.toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: 'Close without action' })).not.toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: 'Change priority' })).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('menuitem', { name: 'Quarantine for restricted safety review' }),
  );
  const safety = screen.getByRole('dialog', { name: 'Quarantine for restricted safety review' });
  expect(
    within(safety).getByRole('button', { name: 'Quarantine for restricted safety review' }),
  ).toBeDisabled();
  expect(within(safety).getByText(/separate from escalating a review for attention/)).toBeVisible();
  expect(f.writes).toHaveLength(1);
});

it('uses an action-specific dialog and shows the confirmed closed result before offering reopen', async () => {
  const f = fixture();
  vi.mocked(f.controller.moderate).mockImplementationOnce(async (input) => {
    vi.mocked(readModerationRecord).mockResolvedValue({
      report: {
        ...f.report,
        summary: { ...f.report.summary, status: 'dismissed' },
        currentDecision: {
          id: reportId,
          action: 'no_violation',
          state: 'active',
          policy_code: 'no_violation',
          severity: 'none',
          rationale: input.reason!,
          member_notice: input.notice!,
          account_action: '',
          account_action_state: '',
          decided_at: '2026-11-23T19:00:00Z',
          restriction_ends_at: '',
        },
      },
      appeal: null,
      owner: null,
      restricted: false,
    });
    return { id: reportId, action: 'no_violation' };
  });
  const actions = await screen.findByRole('button', { name: 'Actions' });
  await waitFor(() => expect(actions).toBeEnabled());
  fireEvent.click(actions);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Close without action' }));
  const dialog = await screen.findByRole('dialog', { name: 'Close without action' });
  expect(within(dialog).queryByLabelText('Action')).not.toBeInTheDocument();
  const submit = within(dialog).getByRole('button', { name: 'Close without action' });
  expect(submit).toBeDisabled();
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Internal rationale/ }), {
    target: { value: 'Synthetic evidence does not establish a violation.' },
  });
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Member notice/ }), {
    target: { value: 'Synthetic report reviewed with no violation found.' },
  });
  fireEvent.click(submit);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(f.controller.moderate).toHaveBeenCalledTimes(1);
  expect(vi.mocked(f.controller.moderate).mock.calls[0]![0]).toMatchObject({
    kind: 'decision',
    action: 'no_violation',
    id: reportId,
  });
  expect(screen.getByRole('status')).toHaveTextContent('Completed');
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  expect(screen.getByRole('menuitem', { name: 'Reopen review (keep enforcement)' })).toBeVisible();
  expect(screen.queryByRole('menuitem', { name: 'Request information' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('menuitem', { name: 'Remove reported content' }),
  ).not.toBeInTheDocument();
});

it('cancels without creating a request and preserves the existing record', async () => {
  const f = fixture();
  const actions = await screen.findByRole('button', { name: 'Actions' });
  await waitFor(() => expect(actions).toBeEnabled());
  fireEvent.click(actions);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Request information' }));
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(f.writes).toHaveLength(0);
});

it('records documented escalation from Actions without transferring ownership or removing content', async () => {
  const f = fixture();
  const actions = await screen.findByRole('button', { name: 'Actions' });
  await waitFor(() => expect(actions).toBeEnabled());
  fireEvent.click(actions);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Escalate review' }));
  const dialog = screen.getByRole('dialog', { name: 'Escalate review' });
  fireEvent.change(within(dialog).getByRole('textbox', { name: /Escalation reason/ }), {
    target: { value: 'Synthetic urgent review needs attention.' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Escalate review' }));
  await screen.findByText('Escalated for attention');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(f.writes).toEqual([
    {
      name: 'admin_escalate_report_workflow_v1',
      args: {
        p_report_id: reportId,
        p_command_id: expect.any(String),
        p_reason: 'Synthetic urgent review needs attention.',
      },
    },
  ]);
  expect(screen.getByRole('status')).toHaveTextContent('In progress');
  expect(screen.getByRole('combobox', { name: 'Owner' })).toHaveValue('Synthetic moderator');
});

it('does not offer actions on an unassigned record or when the conversation read fails', async () => {
  const f = fixture(false);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled());
  expect(screen.queryByRole('heading', { name: 'Reporter conversation' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Actions' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled();
  vi.mocked(employeeWorkflowRequest).mockRejectedValue(Error('Synthetic unavailable read'));
  await act(async () => {
    await invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
  });
  expect(await screen.findByText('Reporter conversation unavailable.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
  expect(f.writes).toHaveLength(0);
});

it('keeps cached assignment and the empty conversation stable during a background refresh', async () => {
  const f = fixture(false);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled());
  const original = vi.mocked(employeeWorkflowRequest).getMockImplementation()!;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (...args) => {
    await gate;
    return original(...args);
  });
  let refresh!: Promise<unknown>;
  await act(async () => {
    refresh = invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
  });
  await waitFor(() => expect(f.cache.isFetching()).toBeGreaterThan(0));
  expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled();
  expect(screen.getByRole('combobox', { name: 'Owner' })).toBeEnabled();
  expect(screen.getByRole('status')).toHaveTextContent('Pending');
  expect(screen.queryByRole('heading', { name: 'Reporter conversation' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  await act(async () => {
    release();
    await refresh;
  });
  expect(screen.getByRole('combobox', { name: 'Owner' })).toHaveValue('Synthetic moderator');
  expect(f.writes).toHaveLength(0);
});

it('retains the report and selected owner on a failed refresh but prevents a new assignment', async () => {
  const f = fixture(false);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign to me' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  vi.mocked(readModerationRecord).mockRejectedValueOnce(Error('Synthetic network failure'));
  await act(async () => {
    await invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
  });
  expect(await screen.findByText(/The report could not be refreshed/)).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Complaint' })).toBeVisible();
  expect(screen.getByRole('combobox', { name: 'Owner' })).toHaveValue('Synthetic moderator');
  expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Assign to me' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled());
  expect(screen.getByRole('combobox', { name: 'Owner' })).toHaveValue('Synthetic moderator');
  expect(f.writes).toHaveLength(0);
});

it.each([401, 403, 404])(
  'removes cached report content when its read returns %s',
  async (status) => {
    const f = fixture();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actions' })).toBeEnabled());
    vi.mocked(readModerationRecord).mockRejectedValueOnce(
      Object.assign(Error('Synthetic denial'), { status }),
    );
    await act(async () => {
      await invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
    });
    expect(await screen.findByText('Report unavailable.')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Complaint' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions' })).not.toBeInTheDocument();
    expect(f.writes).toHaveLength(0);
  },
);

it('does not flash unavailable status or an empty conversation card while the initial reads settle', async () => {
  fixture(false);
  const original = vi.mocked(employeeWorkflowRequest).getMockImplementation()!;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (...args) => {
    await gate;
    return original(...args);
  });
  await waitFor(() => expect(employeeWorkflowRequest).toHaveBeenCalled());
  expect(screen.queryByText('Unavailable', { exact: true })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Reporter conversation' })).not.toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAccessibleName(/Loading report/);
  await act(async () => {
    release();
  });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled());
  expect(screen.getByRole('status')).toHaveTextContent('Pending');
});

it('coalesces foreground events into one refresh without clearing the cache or polling', async () => {
  const f = fixture(false);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled());
  const reads = vi.mocked(readModerationRecord).mock.calls.length;
  const rpcs = vi.mocked(employeeWorkflowRequest).mock.calls.length;
  const cache = f.state.cache;
  vi.useFakeTimers();
  const detach = attachEmployeeReconciliation(f.controller);
  try {
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('online'));
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(f.controller.restore).toHaveBeenCalledTimes(1);
    expect(readModerationRecord).toHaveBeenCalledTimes(reads + 1);
    expect(employeeWorkflowRequest).toHaveBeenCalledTimes(rpcs + 2);
    expect(f.state.cache).toBe(cache);
    expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(readModerationRecord).toHaveBeenCalledTimes(reads + 1);
    expect(employeeWorkflowRequest).toHaveBeenCalledTimes(rpcs + 2);
    expect(f.writes).toHaveLength(0);
  } finally {
    detach();
  }
});

it('disables assignment when a refreshed permission denies it', async () => {
  const f = fixture(false);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled());
  const original = vi.mocked(employeeWorkflowRequest).getMockImplementation()!;
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (...args) => {
    const result = await original(...args);
    return (args[1] as { name: string }).name === 'admin_report_assignment_v1'
      ? { ...(result as object), can_assign: false }
      : result;
  });
  await act(async () => {
    await invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
  });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled());
  expect(screen.getByRole('combobox', { name: 'Owner' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Assign to me' })).toBeDisabled();
  expect(f.writes).toHaveLength(0);
});

it('saves the selected Owner only after Assign without a second picker', async () => {
  const f = fixture(false);
  const owner = await screen.findByRole('combobox', { name: 'Owner' });
  await waitFor(() => expect(owner).toBeEnabled());
  fireEvent.mouseDown(owner);
  fireEvent.click(await screen.findByRole('option', { name: 'Other synthetic reviewer' }));
  expect(f.writes).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
  await waitFor(() => expect(f.writes).toHaveLength(1));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(f.writes[0]).toEqual(
    expect.objectContaining({
      name: 'admin_assign_report_v1',
      args: expect.objectContaining({ p_target: otherReviewer, p_expected_owner: null }),
    }),
  );
});

it('keeps the selected owner and disables retries while saving and reconciling', async () => {
  const f = fixture(false);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign' })).toBeEnabled());
  let acknowledge!: () => void;
  let reconcile!: () => void;
  const receipt = new Promise<void>((resolve) => {
    acknowledge = resolve;
  });
  const refreshed = new Promise<void>((resolve) => {
    reconcile = resolve;
  });
  const original = vi.mocked(employeeWorkflowRequest).getMockImplementation()!;
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (...args) => {
    const result = await original(...args);
    if ((args[1] as { name: string }).name === 'admin_assign_report_v1') await receipt;
    return result;
  });
  vi.mocked(readModerationRecord).mockImplementation(async () => {
    await refreshed;
    return {
      report: { ...f.report, assignedTo: moderatorId },
      appeal: null,
      owner: null,
      restricted: false,
    };
  });
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
  await waitFor(() => expect(f.writes).toHaveLength(1));
  expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Retry assignment' })).not.toBeInTheDocument();
  await act(async () => {
    acknowledge();
  });
  expect(screen.getByRole('combobox', { name: 'Owner' })).toHaveValue('Synthetic moderator');
  expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
  await act(async () => {
    reconcile();
  });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Actions' })).toBeEnabled());
  expect(screen.getByRole('combobox', { name: 'Owner' })).toHaveValue('Synthetic moderator');
  expect(screen.getByRole('status')).toHaveTextContent('In progress');
  expect(f.writes).toHaveLength(1);
});

it('retains an uncertain direct assignment for explicit identical retry without another picker', async () => {
  const f = fixture(false);
  const owner = await screen.findByRole('combobox', { name: 'Owner' });
  await waitFor(() => expect(owner).toBeEnabled());
  const original = vi.mocked(employeeWorkflowRequest).getMockImplementation()!;
  let fail = true;
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (...args) => {
    const result = await original(...args);
    if ((args[1] as { name: string }).name === 'admin_assign_report_v1' && fail) {
      fail = false;
      throw Error('Synthetic lost acknowledgement');
    }
    return result;
  });
  fireEvent.mouseDown(owner);
  fireEvent.click(await screen.findByRole('option', { name: 'Other synthetic reviewer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
  const [retry] = await screen.findAllByRole('button', { name: 'Retry assignment' });
  expect(f.writes).toHaveLength(1);
  fireEvent.click(retry!);
  const dialog = await screen.findByRole('dialog', { name: 'Assign report' });
  expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Retry same assignment' }));
  await waitFor(() => expect(f.writes).toHaveLength(2));
  expect(f.writes[1]).toEqual(f.writes[0]);
});

it('validates an empty Owner, focuses the field, and fills self without saving', async () => {
  const f = fixture(false);
  const assign = await screen.findByRole('button', { name: 'Assign' });
  await waitFor(() => expect(assign).toBeEnabled());
  fireEvent.click(assign);
  const owner = screen.getByRole('combobox', { name: 'Owner' });
  expect(owner).toHaveAttribute('aria-invalid', 'true');
  expect(owner).toHaveFocus();
  expect(owner).toHaveAccessibleDescription('Select an assignee before assigning this report.');
  expect(f.writes).toHaveLength(0);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  expect(owner).toHaveAttribute('aria-invalid', 'false');
  expect(owner).toHaveValue('Synthetic moderator');
  expect(f.writes).toHaveLength(0);
  fireEvent.click(assign);
  await waitFor(() => expect(f.writes).toHaveLength(1));
  expect(f.writes).toEqual([
    expect.objectContaining({
      name: 'admin_assign_report_v1',
      args: expect.objectContaining({ p_target: moderatorId, p_expected_owner: null }),
    }),
  ]);
});

it('lets an authorized user choose another reviewer and cancel without changing ownership', async () => {
  const f = fixture(false);
  const assign = await screen.findByRole('button', { name: 'Assign' });
  await waitFor(() => expect(assign).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Owner' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Other synthetic reviewer' }));
  expect(assign).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(f.writes).toHaveLength(0);
  expect(screen.getByRole('combobox', { name: 'Owner' })).toHaveValue('');
});

it('requires a reassignment reason and only writes after confirmation', async () => {
  const f = fixture();
  const owner = await screen.findByRole('combobox', { name: 'Owner' });
  await waitFor(() => expect(owner).toBeEnabled());
  fireEvent.mouseDown(owner);
  fireEvent.click(await screen.findByRole('option', { name: 'Other synthetic reviewer' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(f.writes).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Save owner' }));
  const dialog = await screen.findByRole('dialog', { name: 'Reassign report' });
  expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
  expect(within(dialog).getByText(/Reassign to Other synthetic reviewer/)).toBeVisible();
  const submit = within(dialog).getByRole('button', { name: 'Reassign' });
  expect(submit).toBeDisabled();
  expect(f.writes).toHaveLength(0);
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Reassignment reason' }), {
    target: { value: 'Synthetic handover for review.' },
  });
  fireEvent.click(submit);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(f.writes).toEqual([
    {
      name: 'admin_assign_report_v1',
      args: {
        p_report_id: reportId,
        p_command_id: expect.any(String),
        p_target: otherReviewer,
        p_expected_owner: moderatorId,
        p_expected_updated_at: '2026-11-23T18:00:00Z',
        p_reason: 'Synthetic handover for review.',
      },
    },
  ]);
});

it('cancels reassignment without a write and never offers clearing an assigned owner', async () => {
  const f = fixture();
  const owner = await screen.findByRole('combobox', { name: 'Owner' });
  await waitFor(() => expect(owner).toBeEnabled());
  expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  fireEvent.mouseDown(owner);
  fireEvent.click(await screen.findByRole('option', { name: 'Other synthetic reviewer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save owner' }));
  fireEvent.click(
    within(await screen.findByRole('dialog', { name: 'Reassign report' })).getByRole('button', {
      name: 'Cancel',
    }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(owner).toHaveValue('Synthetic moderator');
  expect(f.writes).toHaveLength(0);
});

it('restores the saved owner without a redundant save when the self shortcut selects the existing owner', async () => {
  const f = fixture();
  const owner = await screen.findByRole('combobox', { name: 'Owner' });
  await waitFor(() => expect(owner).toBeEnabled());
  expect(screen.getByRole('button', { name: 'Assign to me' })).toBeDisabled();
  fireEvent.mouseDown(owner);
  fireEvent.click(await screen.findByRole('option', { name: 'Other synthetic reviewer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  expect(owner).toHaveValue('Synthetic moderator');
  expect(screen.queryByRole('button', { name: 'Save owner' })).not.toBeInTheDocument();
  expect(screen.queryByText('Owner change not saved.')).not.toBeInTheDocument();
  expect(f.writes).toHaveLength(0);
});

it('shows system evidence without a complaint or an information-request action', async () => {
  const f = fixture(true, false, true);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Actions' })).toBeEnabled());
  expect(screen.getByRole('heading', { name: 'System flagged' })).toBeVisible();
  expect(screen.getByText('Synthetic blocked attempt')).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Complaint' })).not.toBeInTheDocument();
  expect(screen.queryByText('Reporter unavailable')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  expect(screen.queryByRole('menuitem', { name: 'Request information' })).not.toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Close without action' })).toBeVisible();
  expect(f.writes).toHaveLength(0);
});

it('does not invent self eligibility when the reviewer read does not include the operator', async () => {
  const f = fixture(false);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign to me' })).toBeEnabled());
  const original = vi.mocked(employeeWorkflowRequest).getMockImplementation()!;
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (...args) => {
    const result = await original(...args);
    return (args[1] as { name: string }).name === 'admin_report_assignment_v1'
      ? { ...(result as object), items: [{ id: otherReviewer, label: 'Other synthetic reviewer' }] }
      : result;
  });
  await act(async () => {
    await invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
  });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Assign to me' })).toBeDisabled());
  expect(f.writes).toHaveLength(0);
});

it('restores an uncertain report action without submitting it and keeps the review visible', async () => {
  const key = '99770000-0000-4000-8000-000000000002';
  let saved: RecoveryIntent = {
    kind: 'report',
    id: reportId,
    requestId: key,
    name: 'admin_decide_report_v3',
    args: { p_report_id: reportId, p_idempotency_key: key },
    state: 'prepared',
    receipt: null,
    rejection: null,
    acknowledged: false,
  };
  const recover = vi.fn<NonNullable<EmployeeSessionController['decisionRecovery']>>(
    async (input) => {
      if (input.action === 'execute')
        saved = { ...saved, state: 'confirmed', receipt: { report_id: reportId } };
      return saved;
    },
  );
  const f = fixture(true, false, false, recover);
  const retry = await screen.findByRole('button', { name: 'Retry same action' });
  expect(await screen.findByRole('button', { name: 'Actions' })).toBeDisabled();
  expect(await screen.findByText('Current synthetic caption')).toBeVisible();
  expect(recover.mock.calls.every(([input]) => input.action === 'read')).toBe(true);
  fireEvent.click(retry);
  await waitFor(() =>
    expect(screen.getByText('Action recorded. Current record requested.')).toBeVisible(),
  );
  expect(
    recover.mock.calls.filter(([input]) => input.action === 'execute').map(([input]) => input),
  ).toEqual([{ action: 'execute', kind: 'report', id: reportId, requestId: key }]);
  expect(f.controller.moderate).not.toHaveBeenCalled();
  expect(f.writes).toHaveLength(0);
});
