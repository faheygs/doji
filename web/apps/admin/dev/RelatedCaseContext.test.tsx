import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { RelatedCaseContext } from '../src/review/RelatedCaseContext';
import type { CaseEvent } from '../src/review/related-report-history';

function event(kind: CaseEvent['kind'], id: string, decision = id): CaseEvent {
  return {
    kind,
    id,
    report_id: 'report',
    reference: `${kind}-${id}`,
    at: '2026-12-01T12:00:00Z',
    state: kind === 'appeal' ? 'upheld' : 'active',
    policy: 'spam_scam',
    action: 'remove_content',
    severity: 'level_1',
    context: {
      actor: { id: 'actor', name: `Author ${id}` },
      statement: `Statement ${id}`,
      reason: `Reason ${id}`,
      decision_id: decision,
      reviewer: { id: 'reviewer', name: `Reviewer ${id}` },
      reviewed_at: '2026-12-02T14:30:00Z',
    },
  };
}
function show(...events: CaseEvent[]) {
  return render(<RelatedCaseContext group={{ id: 'report', reference: 'RPT-0001', events }} />);
}
it('nests each appeal under its exact decision, not its position or case alone', () => {
  show(
    event('appeal', 'appeal-a', 'decision-a'),
    event('decision', 'decision-b'),
    event('appeal', 'appeal-b', 'decision-b'),
    event('decision', 'decision-a'),
  );
  const sections = screen
    .getAllByRole('region', { name: /^Decision and appeals / })
    .map((section) => within(section));
  expect(sections[0]!.getByText('Reason decision-a')).toBeVisible();
  expect(sections[0]!.getByText('Reason appeal-a')).toBeVisible();
  expect(sections[0]!.queryByText('Reason appeal-b')).not.toBeInTheDocument();
  expect(sections[1]!.getByText('Reason appeal-b')).toBeVisible();
  expect(screen.queryByText(/original decision is not/)).not.toBeInTheDocument();
});
it('gives each stage a labelled surface and separates appeal grounds from its review', () => {
  show(
    event('appeal', 'appeal', 'decision'),
    event('decision', 'decision'),
    event('report', 'report'),
  );
  expect(
    within(screen.getByRole('region', { name: 'The report' })).getByText(
      'Original reporter statement unavailable.',
    ),
  ).toBeVisible();
  expect(screen.queryByText('Statement report')).not.toBeInTheDocument();
  const original = within(screen.getByRole('region', { name: 'Original decision' }));
  expect(original.getByText('Reason decision')).toBeVisible();
  expect(original.queryByText('Reason appeal')).not.toBeInTheDocument();
  const appeal = within(screen.getByRole('region', { name: 'Appeal' }));
  expect(appeal.getByText('Statement appeal')).toBeVisible();
  expect(appeal.getByRole('heading', { name: 'Decision upheld' })).toBeVisible();
  expect(appeal.getByText('Reason appeal')).toBeVisible();
});
it('separates submission and review attribution, including timestamps', () => {
  const appeal = event('appeal', 'appeal');
  show(appeal);
  expect(screen.getByText('Author appeal')).toBeVisible();
  expect(screen.getByText('Reviewer appeal')).toBeVisible();
  const date = (value: string) =>
    new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'long' });
  expect(screen.getByText(`Submitted · ${date(appeal.at)}`)).toBeVisible();
  expect(screen.getByText(`Appeal reviewed · ${date(appeal.context!.reviewed_at!)}`)).toBeVisible();
  expect(screen.getByText(/original decision is not in the loaded history/)).toBeVisible();
});
it('does not invent missing identities, rationale or review dates', () => {
  const appeal = event('appeal', 'appeal');
  appeal.context = {
    actor: null,
    reviewer: null,
    reviewed_at: null,
    statement: null,
    reason: null,
    decision_id: 'missing',
  };
  show(appeal);
  expect(screen.getAllByText('Identity unavailable')).toHaveLength(2);
  expect(screen.getAllByText('Not recorded.')).toHaveLength(2);
  expect(screen.getByText('Appeal reviewed · Time unavailable')).toBeVisible();
});
it('shows pending reviews as pending and renders statements as plain text', () => {
  const appeal = event('appeal', 'appeal');
  appeal.state = 'pending';
  appeal.context!.reviewed_at = null;
  appeal.context!.statement = '<img src=x onerror=alert(1)>';
  const { container } = show(appeal);
  expect(screen.getByText('No appeal review recorded yet.')).toBeVisible();
  expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeVisible();
  expect(container.querySelector('img')).toBeNull();
  expect(screen.queryByText('Reviewer appeal')).not.toBeInTheDocument();
});
