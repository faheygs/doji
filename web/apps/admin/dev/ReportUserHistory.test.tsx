import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { invalidatePortalAreas } from '@doji/portal-data';
import type { EmployeeSessionController, EmployeeSessionState } from '@doji/portal-data/employee';
import { reportRecord } from '@doji/portal-data/moderation-record';
import { reportFixture, reportId, moderatorId } from '../../../tests/moderation-fixture';
import { ReportUserHistory } from '../src/review/ReportUserHistory';
import { employeeWorkflowRequest } from '../src/review/employee-workflow';
import { historyPage } from '../src/review/report-history-contract';
import { relatedCases } from '../src/review/related-report-history';

vi.mock('../src/review/employee-workflow', () => ({ employeeWorkflowRequest: vi.fn() }));
const caches: QueryClient[] = [];
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', () => {
    throw Error('Unmocked request');
  });
});
afterEach(() => {
  caches.splice(0).forEach((c) => c.clear());
  vi.unstubAllGlobals();
});
const id = (n: number) => `99330000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const row = (n: number) => ({
  id: id(n),
  report_id: id(n),
  reference: `RPT-${String(n).padStart(4, '0')}`,
  at: '2026-12-03T12:00:00Z',
  state: 'pending',
  policy: 'spam_scam',
  action: null,
  severity: null,
  context: {
    actor: { id: moderatorId, name: 'Synthetic reporter' },
    statement: 'Synthetic complaint',
    reason: null,
    decision_id: null,
    reviewer: null,
    reviewed_at: null,
  },
});
function fixture(active = true) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  caches.push(cache);
  const state: EmployeeSessionState = {
    phase: 'ready',
    busy: false,
    message: '',
    cache,
    operator: {
      user_id: moderatorId,
      display_name: 'Synthetic reviewer',
      capabilities: { moderation_read: true },
    },
    session: { realm: 'employee', subject: moderatorId, epoch: 'history-test' },
  };
  const controller = { getSnapshot: () => state, isFresh: () => true } as EmployeeSessionController;
  const item = {
    report: reportRecord(reportFixture(), reportId),
    appeal: null,
    owner: null,
    restricted: false,
  };
  const response = (items: unknown[], kind = 'report') => ({
    contract_version: 2,
    report_id: reportId,
    subject_id: item.report.subject?.id ?? reportId,
    kind,
    items,
  });
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_route, body) =>
    response([], (body as unknown as { args: { p_kind: string } }).args.p_kind),
  );
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter>
        <ReportUserHistory controller={controller} item={item} active={active} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { cache, state, response, controller, item };
}
it('does not load history while another record tab is active', () => {
  fixture(false);
  expect(employeeWorkflowRequest).not.toHaveBeenCalled();
});
it('groups case history and advances only unfinished bounded streams', async () => {
  const f = fixture();
  await screen.findByText('No other cases found for this account.');
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_route, body) => {
    const args = (body as unknown as { args: { p_kind: string; p_before_id: string | null } }).args;
    return f.response(
      args.p_kind === 'report'
        ? args.p_before_id
          ? [row(21)]
          : Array.from({ length: 21 }, (_, n) => row(n + 1))
        : [],
      args.p_kind,
    );
  });
  await act(async () => {
    await invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
  });
  fireEvent.click(await screen.findByRole('tab', { name: /RPT-0001/ }));
  expect(
    within(screen.getByRole('article', { name: 'RPT-0001' })).getByRole('link', {
      name: 'Open case',
    }),
  ).toHaveAttribute('href', `/moderation/reports/${id(1)}`);
  expect(screen.queryByText('RPT-0021')).not.toBeInTheDocument();
  vi.mocked(employeeWorkflowRequest).mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Load earlier activity' }));
  await screen.findByRole('tab', { name: /RPT-0021/ });
  expect(employeeWorkflowRequest).toHaveBeenCalledTimes(1);
  expect(employeeWorkflowRequest).toHaveBeenLastCalledWith(
    f.controller,
    expect.objectContaining({
      args: expect.objectContaining({ p_limit: 20, p_before_id: id(20) }),
    }),
    expect.any(Function),
  );
  expect(screen.queryByRole('button', { name: 'Load earlier activity' })).not.toBeInTheDocument();
});
it('does not display failed reads as empty or leave stale sensitive history visible', async () => {
  const f = fixture();
  await screen.findByText('No other cases found for this account.');
  vi.mocked(employeeWorkflowRequest).mockRejectedValue(Error('Unavailable'));
  await act(async () => {
    await invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
  });
  expect(await screen.findByText(/Related cases couldn’t be loaded/)).toBeVisible();
  expect(screen.queryByText('No other cases found for this account.')).not.toBeInTheDocument();
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_route, body) =>
    f.response([], (body as unknown as { args: { p_kind: string } }).args.p_kind),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('No other cases found for this account.');
});

it('combines allegations, reversed decisions and appeals without duplicating the current case', () => {
  const report = { ...row(1), kind: 'report' as const };
  const decision = {
    ...row(2),
    kind: 'decision' as const,
    report_id: id(1),
    reference: 'RPT-0001',
    state: 'reversed',
  };
  const appeal = {
    ...row(3),
    kind: 'appeal' as const,
    report_id: id(1),
    reference: 'APL-0003',
    state: 'approved',
  };
  const groups = relatedCases(
    [report, decision, appeal, report, { ...row(4), kind: 'report', report_id: reportId }],
    reportId,
  );
  expect(groups).toHaveLength(1);
  expect(groups[0]?.reference).toBe('RPT-0001');
  expect(groups[0]?.events).toHaveLength(3);
  expect(groups[0]?.events.map((e) => e.state)).toContain('reversed');
  expect(relatedCases([{ ...report, report_id: reportId }], reportId)).toEqual([]);
});

it('shows the selected case’s report, reversed decision and appeal together', async () => {
  const f = fixture();
  await screen.findByText('No other cases found for this account.');
  vi.mocked(employeeWorkflowRequest).mockImplementation(async (_route, body) => {
    const kind = (body as unknown as { args: { p_kind: string } }).args.p_kind;
    const entry =
      kind === 'report'
        ? row(1)
        : {
            ...row(kind === 'decision' ? 2 : 3),
            report_id: id(1),
            reference: kind === 'decision' ? 'RPT-0001' : 'APL-0003',
            state: kind === 'decision' ? 'reversed' : 'approved',
            action: 'remove_content',
            context: {
              actor: { id: moderatorId, name: 'Synthetic reviewer' },
              statement: 'Synthetic appeal grounds',
              reason:
                kind === 'decision'
                  ? 'Original evidence supported removal.'
                  : 'New evidence changed the finding.',
              decision_id: id(2),
              reviewer: { id: moderatorId, name: 'Synthetic appeal reviewer' },
              reviewed_at: '2026-12-04T12:00:00Z',
            },
          };
    return f.response(
      [
        entry,
        {
          ...entry,
          id: id(4),
          report_id: reportId,
          context: { ...entry.context, decision_id: kind === 'report' ? null : id(4) },
        },
      ],
      kind,
    );
  });
  await act(async () => {
    await invalidatePortalAreas(f.cache, f.state.session!, ['safety']);
  });
  await screen.findByRole('tab', { name: /RPT-0001/ });
  expect(screen.getByText('Original reporter statement unavailable.')).toBeVisible();
  expect(screen.queryByText('Synthetic complaint')).not.toBeInTheDocument();
  expect(screen.getByText('Original evidence supported removal.')).toBeVisible();
  expect(screen.getByText('New evidence changed the finding.')).toBeVisible();
  expect(screen.getByText('Synthetic appeal reviewer')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Decision reversed' })).toBeVisible();
  expect(screen.getAllByRole('heading', { name: 'Original decision' })).toHaveLength(1);
  expect(screen.getByText('remove content')).toBeVisible();
  expect(screen.queryByText('RPT-0004')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Decisions' })).not.toBeInTheDocument();
});
it('rejects mismatched report/subject/type, duplicate rows and oversized or malformed responses', () => {
  const valid = {
    contract_version: 2,
    report_id: reportId,
    subject_id: reportId,
    kind: 'report',
    items: [row(1)],
  };
  expect(historyPage(valid, reportId, reportId, 'report', 20).items).toHaveLength(1);
  for (const invalid of [
    null,
    { ...valid, report_id: id(99) },
    { ...valid, subject_id: id(99) },
    { ...valid, kind: 'appeal' },
    { ...valid, contract_version: 1 },
    { ...valid, items: [{ ...row(1), context: undefined }] },
    {
      ...valid,
      items: [
        { ...row(1), context: { ...row(1).context, actor: { id: 'bad', name: 'Wrong actor' } } },
      ],
    },
    { ...valid, items: [row(1), row(1)] },
    { ...valid, items: Array.from({ length: 22 }, (_, n) => row(n + 1)) },
    { ...valid, items: [{ ...row(1), at: 'bad' }] },
  ])
    expect(() => historyPage(invalid, reportId, reportId, 'report', 20)).toThrow();
});
