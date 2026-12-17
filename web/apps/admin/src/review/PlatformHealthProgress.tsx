import { Alert, Box, Chip, Divider, Paper, Stack, Typography } from '@mui/material';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import { progressFresh } from '../../../../packages/portal-data/src/platform-progress';
import type { PlatformProgress } from '../../../../packages/portal-data/src/platform-progress';
import { observation } from '../connected/OperationsTables';
import { CleanupExplanations } from './CleanupExplanations';

const phaseLabels = {
  scheduled: 'Scheduled',
  awaiting_activation: 'Awaiting activation',
  live: 'Live',
  elapsed: 'Awaiting close',
  closed: 'Closed',
};
const issueLabels = {
  invalid_schedule: 'Check the scheduled time.',
  invalid_participation_window: 'Check the participation window.',
  invalid_poll_options: 'Correct the poll choices.',
  poll_card_unavailable: 'The live poll card is unavailable.',
};
type Occurrence = NonNullable<
  Extract<PlatformProgress['readiness'], { status: 'ready' }>['current']
>;
function Doji({ label, item }: { label: string; item: Occurrence | null }) {
  const attention =
    item &&
    (item.state === 'needs_attention' || ['awaiting_activation', 'elapsed'].includes(item.phase));
  return (
    <Stack spacing={1}>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography sx={{ fontWeight: 600 }}>{label}</Typography>
        <Chip
          size="small"
          color={attention ? 'warning' : 'default'}
          label={item ? phaseLabels[item.phase] : 'Not scheduled'}
        />
      </Stack>
      {item ? (
        <>
          <Typography variant="body2" color="text.secondary">
            {observation(item.scheduled_at)} ·{' '}
            {item.audience === 'selected_members' ? 'Selected members' : 'All members'}
          </Typography>
          {item.issues.map((issue) => (
            <Alert key={issue} severity="warning">
              {issueLabels[issue]}
            </Alert>
          ))}
          {!item.issues.length && (
            <Typography variant="body2">
              {item.state === 'limited'
                ? 'Poll choices exceed the check limit.'
                : item.phase === 'awaiting_activation'
                  ? 'Scheduled time has passed. Check activation.'
                  : item.phase === 'elapsed'
                    ? 'Participation has ended. Check close processing.'
                    : item.phase === 'closed'
                      ? 'Closed; no live content check required.'
                      : 'Configuration checks passed.'}
            </Typography>
          )}
        </>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {label === 'Next Doji'
            ? 'No upcoming occurrence was found. Review the schedule.'
            : 'No previous occurrence was found.'}
        </Typography>
      )}
    </Stack>
  );
}
function Unavailable({ status, stale }: { status: string; stale: boolean }) {
  return (
    <Alert severity="warning">
      {stale
        ? 'Reading outdated. Current status is not verified.'
        : status === 'disabled'
          ? 'This check is not enabled.'
          : 'Reading unavailable. Current status is not verified.'}
    </Alert>
  );
}
export function PlatformHealthProgress({
  data,
  failed,
}: {
  data: EmployeeHealth | undefined;
  failed: boolean;
}) {
  const readiness = data?.progress.readiness,
    cleanup = data?.progress.cleanup;
  const ready = !failed && readiness?.status === 'ready' && progressFresh(readiness.observed_at);
  const clean = !failed && cleanup?.status === 'ready' && progressFresh(cleanup.observed_at);
  const receipts = data?.workflows?.receipts.filter((row) => row.workflow === 'maintenance') ?? [];
  const latest = [...receipts].sort(
    (a, b) => Date.parse(b.observed_at) - Date.parse(a.observed_at),
  )[0];
  const success = receipts.find((row) => row.outcome === 'succeeded');
  const recovered =
    latest?.outcome === 'succeeded' &&
    receipts.some(
      (row) =>
        row.outcome === 'failed' && Date.parse(row.observed_at) < Date.parse(latest.observed_at),
    );
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
      <Paper variant="outlined" component="section" aria-label="Doji readiness" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">
            Doji readiness
          </Typography>
          {ready ? (
            <>
              <Doji label="Latest Doji" item={readiness.current} />
              <Divider />
              <Doji label="Next Doji" item={readiness.next} />
              <Typography variant="caption" color="text.secondary">
                Checked {observation(readiness.observed_at)} · Configuration, not phone delivery.
              </Typography>
            </>
          ) : (
            <Unavailable
              status={readiness?.status ?? 'unavailable'}
              stale={!failed && readiness?.status === 'ready'}
            />
          )}
        </Stack>
      </Paper>
      <Paper variant="outlined" component="section" aria-label="Cleanup progress" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">
            Cleanup progress
          </Typography>
          {clean ? (
            <>
              {latest && (
                <Chip
                  sx={{ alignSelf: 'flex-start' }}
                  size="small"
                  color={latest.outcome === 'failed' ? 'warning' : 'default'}
                  label={recovered ? 'Last run recovered' : `Last run ${latest.outcome}`}
                />
              )}
              {(
                [
                  ['Media', cleanup.media],
                  ['Deleted accounts', cleanup.accounts],
                ] as const
              ).map(([label, value]) => {
                return (
                  <Stack key={String(label)} spacing={0.5}>
                    <Typography sx={{ fontWeight: 600 }}>
                      {label} · {value.count}
                      {value.limited ? '+' : ''} queued
                    </Typography>
                    {value.count > 0 && (
                      <>
                        <Typography variant="body2">
                          {value.pending} awaiting checks · {value.waiting} waiting ·{' '}
                          {value.protected}{' '}
                          {label === 'Media' ? 'protected for review' : 'retained accounts'}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          Oldest {observation(value.oldest_at)}
                        </Typography>
                      </>
                    )}
                    {value.limited && (
                      <Typography variant="caption">
                        Breakdown covers the oldest 100 only.
                      </Typography>
                    )}
                  </Stack>
                );
              })}
              {cleanup.accounts.retry_at && (
                <Typography variant="body2">
                  Next account retry eligible {observation(cleanup.accounts.retry_at)}
                </Typography>
              )}
              <Divider />
              <CleanupExplanations cleanup={cleanup} details={data?.progress.details} />
              <Typography variant="body2">
                Last completed run: {success ? observation(success.observed_at) : 'Not recorded'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Checked {observation(cleanup.observed_at)} · Holds are preserved. Pending items
                still require worker checks.
              </Typography>
            </>
          ) : (
            <Unavailable
              status={cleanup?.status ?? 'unavailable'}
              stale={!failed && cleanup?.status === 'ready'}
            />
          )}
        </Stack>
      </Paper>
    </Box>
  );
}
