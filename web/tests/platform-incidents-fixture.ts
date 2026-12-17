/** Synthetic incident observations; never imported by a connected entry. */
export function incidentsFixture(at = new Date().toISOString()) {
  return {
    status: 'ready',
    observed_at: at,
    media_wait_until: at,
    account_wait_until: null,
    last_attempt: { outcome: 'failed', phase: 'post_media', observed_at: at },
    latest: ['current_doji', 'next_doji', 'readiness_read', 'cleanup_read', 'cleanup_run'].map(
      (signal) => ({
        signal,
        observed_at: at,
        state: signal === 'cleanup_run' ? 'failed' : 'passed',
        reason: signal === 'cleanup_run' ? 'cleanup_failed' : null,
      }),
    ),
    open_signals: ['cleanup_run'],
    incidents: [
      {
        id: 1,
        signal: 'cleanup_run',
        reason: 'cleanup_failed',
        phase: 'post_media',
        opened_at: at,
        last_observed_at: at,
        ended_at: null as string | null,
        ended_reason: null as string | null,
      },
    ],
  };
}
