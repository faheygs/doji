import { Alert, Box, Chip, Paper, Stack, Typography } from '@mui/material';
import type { CompletionHealth } from '../../../../packages/portal-data/src/completion-health';
import { progressFresh } from '../../../../packages/portal-data/src/platform-progress';
import { observation } from '../connected/OperationsTables';
import { completionChecks } from './completion-health-checks';
import { CompletionInvestigation } from './CompletionInvestigation';
import type { CompletionInvestigation as History } from '../../../../packages/portal-data/src/completion-investigation';

export function PlatformCompletionHealth({
  data,
  failed,
  history,
}: {
  data: CompletionHealth | undefined;
  failed: boolean;
  history?: History | undefined;
}) {
  const current = !failed && data?.status === 'ready' && progressFresh(data.observed_at);
  const checks = completionChecks(failed ? undefined : data, Date.now());
  return (
    <Paper
      variant="outlined"
      component="section"
      aria-label="Completion and reward health"
      sx={{ p: 2 }}
    >
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          Completion & rewards
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
          {checks.map((check) => (
            <Stack key={check.id} spacing={1}>
              <Typography sx={{ fontWeight: 600 }}>{check.name}</Typography>
              <Chip
                size="small"
                sx={{ alignSelf: 'flex-start' }}
                label={check.label}
                color={
                  check.state === 'watch'
                    ? 'warning'
                    : check.state === 'healthy'
                      ? 'success'
                      : 'default'
                }
              />
            </Stack>
          ))}
        </Box>
        {current ? (
          <>
            <Typography variant="body2" color="text.secondary">
              Doji scheduled {observation(data.scheduled_at)}
            </Typography>
            {data.checked > 0 && (
              <Typography variant="body2">
                {data.matched} matched rewards · {data.sparks} completion Sparks verified
                {data.unverified > 0 ? ` · ${data.unverified} not verified` : ''}
              </Typography>
            )}
            {data.invalid + data.missing + data.mismatched + data.duplicate > 0 && (
              <Alert severity="warning">
                {data.invalid > 0 && <div>{data.invalid} completion timestamps need review.</div>}
                {data.missing > 0 && (
                  <div>
                    {data.missing} completions have a missing reward receipt or ledger entry.
                  </div>
                )}
                {data.mismatched > 0 && (
                  <div>{data.mismatched} rewards have inconsistent amounts or reasons.</div>
                )}
                {data.duplicate > 0 && (
                  <div>{data.duplicate} completions have duplicate reward entries.</div>
                )}
                Check the server records before making any reward correction.
              </Alert>
            )}
            {data.recovered_at && (
              <Typography variant="body2">Recovered {observation(data.recovered_at)}</Typography>
            )}
            {data.limited && (
              <Alert severity="info">
                Sample limited to 100 completions. This is not a full-occurrence check.
              </Alert>
            )}
            {data.policy === 'not_covered' && (
              <Alert severity="info">
                This occurrence uses a reward policy this check does not cover.
              </Alert>
            )}
            <Typography variant="caption" color="text.secondary">
              Checked {observation(data.observed_at)}. Completion Sparks only; exact speed-band
              eligibility, bonuses, XP and failed attempts are not verified.
            </Typography>
          </>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {checks[0]?.label === 'No Doji to check'
              ? 'No past or active Doji was found.'
              : 'Current completion and reward health is not verified.'}
          </Typography>
        )}
        <CompletionInvestigation data={data} history={history} failed={failed} />
      </Stack>
    </Paper>
  );
}
