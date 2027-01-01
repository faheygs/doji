export function serverHealthFixture(now = Date.now()) {
  return { status: 'ready', attempted_at: new Date(now).toISOString(),
    window_start: new Date(now - 360000).toISOString(), window_end: new Date(now - 60000).toISOString(),
    rows: [{ lane: 'sign_in', outcome: 'failed', count: 2, last_at: new Date(now - 90000).toISOString() }],
    history: [{ lane: 'sign_in', failed_at: new Date(now - 100000).toISOString(), last_failed_at: new Date(now - 90000).toISOString(), recovered_at: null, last_success_at: null }] };
}
