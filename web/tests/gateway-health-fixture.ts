export function gatewayHealthFixture(now = Date.now()) {
  return { status: 'ready', attempted_at: new Date(now).toISOString(), window_start: new Date(now - 360000).toISOString(),
    window_end: new Date(now - 60000).toISOString(), rows: ['gateway', 'reads'].map(lane => ({ lane,
      count: 2, errors: 1, rejected: 0, throttled: 0, unknown: 0, hits: 0, misses: 0, average_ms: 500, max_ms: 900 })),
    history: [{ lane: 'gateway', failed_at: new Date(now - 180000).toISOString(), last_failed_at: new Date(now - 120000).toISOString(), recovered_at: null as string | null }] };
}
