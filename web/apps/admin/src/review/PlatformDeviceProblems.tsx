import { Alert, Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import { deviceProblems, type DeviceHistoryTarget } from './device-problems';

export function PlatformDeviceProblems({ data, failed, paused, onOpen }: {
  data: EmployeeHealth['mobile_workflows'] | undefined;
  failed: boolean;
  paused: boolean;
  onOpen(target?: DeviceHistoryTarget): void;
}) {
  const available = !failed && data?.status === 'ready';
  const checked = Date.parse(data?.checked_at ?? '');
  const stale = paused || !Number.isFinite(checked) || Date.now() - checked > 180000 || checked > Date.now() + 60000;
  return <Paper component="section" aria-labelledby="device-problems-title" variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
    <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2, alignItems: 'center' }}>
      <Typography id="device-problems-title" component="h2" variant="h6">Reported app problems</Typography>
      <Button onClick={() => onOpen()}>View all history</Button>
    </Stack>
    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
      Device reports, not confirmed service outages. Missing recovery does not prove a problem is ongoing.
    </Typography>
    {!available ? <Alert severity="info">{!failed && data?.status === 'disabled'
      ? 'Device reporting is not enabled.' : 'Device reports could not be checked.'}</Alert> : <>
      {stale && <Alert severity="warning" sx={{ mb: 2 }}>Latest readings are unavailable. Showing previously received history.</Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        {(['account', 'submission'] as const).map(kind => {
          const history = kind === 'account' ? data.account_history : data.submission_history;
          const problems = deviceProblems(data, kind);
          const pending = problems.filter(row => !row.recovered).length;
          return <Paper key={kind} variant="outlined" sx={{ p: 2, minWidth: 0 }}>
            <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>{kind === 'account' ? 'Accounts & profiles' : 'Submissions'}</Typography>
            {!history || history.status !== 'ready' ? <Typography color="text.secondary">
              {history?.status === 'unavailable' ? 'History unavailable.' : 'History not enabled.'}
            </Typography> : <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Latest history: {pending} without reported recovery · {problems.length - pending} recovered
              </Typography>
              {(history.limited || history.rows.some(row => row.limited)) && <Typography variant="caption">Limited history; counts are not complete.</Typography>}
              {!problems.length && <Typography variant="body2">No problems in the received history. This does not establish app health.</Typography>}
              {problems.slice(0, 3).map(row => <Stack key={row.journey} sx={{ py: 1.5, gap: 0.5, borderTop: 1, borderColor: 'divider' }}>
                <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography sx={{ fontWeight: 600 }}>{row.label} · {row.platform === 'ios' ? 'iOS' : 'Android'}</Typography>
                  <Chip size="small" variant="outlined" color={row.recovered ? 'success' : 'warning'} label={row.state} />
                </Stack>
                <Typography variant="caption" color="text.secondary">Last reported {new Date(row.at).toLocaleString()}</Typography>
                <Button size="small" sx={{ alignSelf: 'flex-start' }} aria-label={`View ${row.label} ${row.platform} history`} onClick={() => onOpen({ kind, journey: row.journey })}>View history</Button>
              </Stack>)}
            </>}
          </Paper>;
        })}
      </Box>
    </>}
  </Paper>;
}
