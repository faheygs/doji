import { completionFixture } from './completion-health-fixture';
export function investigationFixture(at = new Date().toISOString()) {
  const first = {
    participant_id: '99810000-0000-4000-8000-000000000002',
    account_id: '99810000-0000-4000-8000-000000000003',
    completed_at: at,
    outcome: 'mismatch',
    issues: ['mismatch'],
    receipt_amount: 20,
    ledger_reference: 'economy_v2:completion:99810000-0000-4000-8000-000000000002',
    ledger: [
      { id: '99810000-0000-4000-8000-000000000004', amount: 99, reason: 'challenge_complete' },
    ],
  };
  const incident = {
    id: 1,
    event_id: completionFixture(at).event_id,
    participant_id: first.participant_id,
    reason: 'mismatch',
    opened_at: at,
    last_observed_at: at,
    recovered_at: null,
    first_evidence: first,
    last_evidence: first,
    recovery_evidence: null,
  };
  return {
    first,
    incident,
    history: { status: 'ready', observed_at: at, limited: false, incidents: [incident] },
    completion: {
      ...completionFixture(at),
      checked: 1,
      matched: 0,
      mismatched: 1,
      sparks: 0,
      records: [first],
    },
  };
}
