import { expect, it } from 'vitest';
import { completionInvestigation, completionRecords } from './completion-investigation';
import { investigationFixture } from '../../../tests/completion-investigation-fixture';
import { completionHealth } from './completion-health';

it('keeps the retained connected-mode disabled projection exact', () => {
  expect(completionHealth({ status: 'disabled' })).toStrictEqual({ status: 'disabled' });
  expect(completionInvestigation(undefined)).toStrictEqual({ status: 'unavailable' });
});

it('projects fixed evidence, retains recovery and rejects malformed or oversized records', () => {
  const { first, history, incident } = investigationFixture();
  expect(completionRecords([{ ...first, private: 'discard' }])).toEqual(completionRecords([first]));
  expect(completionInvestigation(history).status).toBe('ready');
  const recovered = {
    ...incident,
    recovered_at: incident.opened_at,
    recovery_evidence: {
      ...first,
      outcome: 'matched',
      issues: [],
      ledger: [{ ...first.ledger[0], amount: 20 }],
    },
  };
  expect(completionInvestigation({ ...history, incidents: [recovered] }).status).toBe('ready');
  for (const records of [
    null,
    [first, first],
    Array(101).fill(first),
    [{ ...first, participant_id: 'bad' }],
    [{ ...first, account_id: 'bad' }],
    [{ ...first, completed_at: 'bad' }],
    [{ ...first, ledger_reference: 'bad' }],
    [{ ...first, issues: ['unknown'] }],
    [{ ...first, issues: [] }],
    [{ ...first, issues: ['mismatch', 'mismatch'] }],
    [{ ...first, ledger: Array(3).fill(first.ledger[0]) }],
    [{ ...first, receipt_amount: 2.1 }],
    [{ ...first, ledger: [{ ...first.ledger[0], reason: 'secret' }] }],
  ])
    expect(completionRecords(records).status).toBe('unavailable');
  for (const value of [
    null,
    {},
    { ...history, incidents: Array(26).fill(incident) },
    { ...history, incidents: [incident, incident] },
    { ...history, limited: 'false' },
    { ...history, observed_at: 'bad' },
    ...[
      { id: 0 },
      { event_id: 'bad' },
      { reason: 'private' },
      { participant_id: first.account_id },
      { recovered_at: incident.opened_at },
      { last_observed_at: '2000-01-01' },
      { recovery_evidence: first },
      { first_evidence: { ...first, issues: ['missing_ledger'] } },
    ].map((patch) => ({ ...history, incidents: [{ ...incident, ...patch }] })),
  ])
    expect(completionInvestigation(value).status).toBe('unavailable');
});
