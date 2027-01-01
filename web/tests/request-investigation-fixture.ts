export function requestInvestigationFixture(at = Date.now(), failed = true) {
  const row = { kind: 'reads', operation: 'feed', count: 1, successes: failed ? 0 : 1, errors: failed ? 1 : 0,
    rejected: 0, throttled: 0, unknown: 0, relay_delays: 0, total_ms: failed ? 6000 : 45, max_ms: failed ? 6000 : 45,
    backend_max_ms: null, wake_max_ms: null, stages: failed ? [{ stage: 'origin_fetch', count: 1 }] : [] };
  return { status: 'ready', attempted_at: new Date(at).toISOString(), window_start: new Date(at - 360000).toISOString(),
    window_end: new Date(at - 60000).toISOString(), rows: [row], history_limited: false,
    history: [{ kind: 'reads', operation: 'feed', issue: 'failure', failed_at: new Date(at - 180000).toISOString(),
      last_failed_at: new Date(at - 120000).toISOString(), recovered_at: failed ? null : new Date(at - 60000).toISOString(),
      evidence: { ...row, successes: 0, errors: 1, total_ms: 6000, max_ms: 6000, stages: [{ stage: 'origin_fetch', count: 1 }] }, recovery: failed ? null : row }] };
}
