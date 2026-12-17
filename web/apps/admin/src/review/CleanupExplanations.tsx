import { Alert, Stack, Typography } from '@mui/material';
import type { PlatformProgress } from '../../../../packages/portal-data/src/platform-progress';
import { progressFresh } from '../../../../packages/portal-data/src/platform-progress';
import { phaseNames } from '../../../../packages/portal-data/src/workflow-health';
import { observation } from '../connected/OperationsTables';

export function CleanupExplanations({
  cleanup,
  details,
}: {
  cleanup: Extract<PlatformProgress['cleanup'], { status: 'ready' }>;
  details: PlatformProgress['details'] | undefined;
}) {
  const current = details?.status === 'ready' && progressFresh(details.observed_at);
  const attempt = current ? details.last_attempt : null;
  return (
    <Stack spacing={1}>
      {current && details.open_signals.includes('cleanup_run') && (
        <Alert severity="warning">
          A cleanup failure is unresolved. A waiting run does not confirm recovery.
        </Alert>
      )}
      {attempt && (
        <Typography variant="body2">
          Last attempt: {observation(attempt.observed_at)} ·{' '}
          {attempt.outcome === 'succeeded'
            ? 'Completed'
            : attempt.outcome === 'failed'
              ? 'Failed'
              : 'Deferred'}{' '}
          · {phaseNames[attempt.phase]}
        </Typography>
      )}
      {cleanup.media.protected > 0 && (
        <Typography variant="body2">
          Review evidence is protected. Cleanup will not remove it.
        </Typography>
      )}
      {cleanup.accounts.protected > 0 && (
        <Typography variant="body2">
          Retained accounts still exist; their account media is not eligible for cleanup.
        </Typography>
      )}
      {cleanup.media.waiting > 0 && (
        <Typography variant="body2">
          Media is reserved by an active cleanup claim.
          {current && details.media_wait_until
            ? ` Earliest claim expiry: ${observation(details.media_wait_until)}.`
            : ''}
        </Typography>
      )}
      {cleanup.accounts.waiting > 0 && (
        <Typography variant="body2">
          Account cleanup is waiting for a retry or active claim.
          {current && details.account_wait_until
            ? ` Earliest eligibility: ${observation(details.account_wait_until)}.`
            : ''}
        </Typography>
      )}
      {cleanup.media.pending + cleanup.accounts.pending > 0 && (
        <Typography variant="body2">
          Pending items still need worker checks. An exact blocking reason has not been recorded.
        </Typography>
      )}
      {cleanup.media.waiting + cleanup.accounts.waiting > 0 && (
        <Typography variant="caption" color="text.secondary">
          Eligibility is not a scheduled run time.
        </Typography>
      )}
    </Stack>
  );
}
