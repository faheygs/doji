/** Synthetic monitoring data. Never imported by connected entry points. */
export const progressFixture = (at = new Date().toISOString()) => ({
  status: 'ready',
  readiness: {
    status: 'ready',
    observed_at: at,
    current: null,
    next: {
      enabled: true,
      state: 'checked',
      phase: 'scheduled',
      audience: 'all_members',
      scheduled_at: at,
      activated_at: null,
      closes_at: null,
      poll_options: 'verified',
      poll_card: 'not_checked_before_activation',
      issues: [],
    },
  },
  cleanup: {
    status: 'ready',
    observed_at: at,
    media: { count: 2, limited: false, oldest_at: at, held: 1, waiting: 1, pending: 0 },
    accounts: {
      count: 0,
      limited: false,
      oldest_at: null,
      retained: 0,
      waiting: 0,
      pending: 0,
      retry_at: null,
    },
  },
});
