export function completionFixture(at = new Date().toISOString()) {
  return {
    status: 'ready',
    observed_at: at,
    scheduled_at: at,
    event_id: '99810000-0000-4000-8000-000000000001',
    policy: 'economy_v2',
    checked: 2,
    invalid: 0,
    matched: 2,
    missing: 0,
    mismatched: 0,
    duplicate: 0,
    unverified: 0,
    sparks: 40,
    limited: false,
    failed_at: null,
    recovered_at: null,
  };
}
