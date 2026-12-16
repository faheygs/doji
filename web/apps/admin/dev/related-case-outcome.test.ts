import { expect, it } from 'vitest';
import { caseOutcome } from '../src/review/related-case-outcome';
import type { CaseEvent, RelatedCase } from '../src/review/related-report-history';

function event(kind: CaseEvent['kind'], state: string, action = 'remove_profile_photo'): CaseEvent {
  return {
    id: kind,
    kind,
    state,
    action,
    policy: 'impersonation',
    severity: 'level_1',
    at: '2026-12-01T12:00:00Z',
    report_id: 'test-report',
    reference: 'RPT-0016',
    context: {
      actor: null,
      statement: null,
      reason: null,
      reviewer: null,
      reviewed_at: null,
      decision_id: kind === 'report' ? null : 'decision',
    },
  };
}
function group(...events: CaseEvent[]): RelatedCase {
  return { id: 'test-report', reference: 'RPT-0016', events };
}
it('separates an allegation from a no-violation finding', () => {
  const summary = caseOutcome(
    group(event('report', 'dismissed'), event('decision', 'active', 'no_violation')),
    true,
  );
  expect(summary.headline).toBe('No violation found');
  expect(summary.reported).toBe('Impersonation');
  expect(summary.decision).toBe('No violation found; closed without action.');
  expect(summary.appeal).toBe('No appeal recorded.');
});
it.each([
  ['active', 'upheld', 'Decision upheld on appeal'],
  ['reversed', 'reversed', 'Decision overturned on appeal'],
  ['active', 'pending', 'Decision under appeal'],
  ['superseded', 'upheld', 'Decision replaced'],
])('summarizes %s decisions and %s appeals', (state, appeal, headline) => {
  expect(caseOutcome(group(event('decision', state), event('appeal', appeal)), true).headline).toBe(
    headline,
  );
});
it('does not infer an appeal caused a reversal when no appeal is recorded', () => {
  const summary = caseOutcome(group(event('decision', 'reversed')), true);
  expect(summary.headline).toBe('Decision reversed');
  expect(summary.decision).toContain('This decision was reversed.');
});
it('never attributes an appeal to a different decision in the same case', () => {
  const appeal = event('appeal', 'reversed');
  appeal.context!.decision_id = 'another-decision';
  expect(caseOutcome(group(event('decision', 'reversed'), appeal), true).headline).toBe(
    'Review the case history',
  );
});
it('does not present quarantine as a final violation finding', () => {
  const summary = caseOutcome(group(event('decision', 'active', 'quarantine')), true);
  expect(summary.headline).toBe('Awaiting safety review');
  expect(summary.decision).toContain('not a final violation finding');
});
it('does not equate missing or partial reads to a clean record', () => {
  const summary = caseOutcome(group(event('report', 'pending')), false);
  expect(summary.headline).toBe('Partial case history');
  expect(summary.appeal).toBe('No appeal in loaded history.');
  expect(summary.decision).toBe('No decision in loaded history.');
  expect(caseOutcome(group(event('report', 'pending')), true).headline).toBe(
    'No decision recorded',
  );
});
it('does not pair multiple decisions or appeals using a case-level link', () => {
  const decisions = group(
    event('decision', 'active'),
    event('decision', 'reversed'),
    event('appeal', 'reversed'),
  );
  expect(caseOutcome(decisions, true).headline).toBe('Review the case history');
  expect(caseOutcome(decisions, true).decision).toContain('Multiple decisions');
  const appeals = group(
    event('decision', 'active'),
    event('appeal', 'upheld'),
    event('appeal', 'pending'),
  );
  expect(caseOutcome(appeals, true).headline).toBe('Review the case history');
  expect(caseOutcome(appeals, true).appeal).toContain('Multiple appeals');
});
it('does not treat account deletion or inconsistent appeal states as an upheld finding', () => {
  expect(caseOutcome(group(event('appeal', 'closed_account_deleted')), true).appeal).toContain(
    'not a finding',
  );
  expect(
    caseOutcome(group(event('decision', 'active'), event('appeal', 'reversed')), true).headline,
  ).toBe('Review the case history');
});
