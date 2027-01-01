import { Alert, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { serverHealthCurrent, serverLanes, type ServerHealth, type ServerLane } from '../../../../packages/portal-data/src/server-health';
import { observation } from '../connected/OperationsTables';

const failureText: Record<string, string> = {
  access_denied: 'Log access was denied. Check the Staging read token and its expiry.',
  configuration: 'The Staging log reader is not configured.',
  rate_limited: 'The log provider is rate-limiting this check.',
  timeout: 'The log provider did not respond in time.',
  network: 'The log provider could not be reached.',
  invalid_response: 'The log provider returned an unsupported response.',
  provider_error: 'The log provider returned an error.',
};
export function PlatformServerHealth({ data, failed }: { data: ServerHealth | undefined; failed: boolean }) {
  const current = !failed && serverHealthCurrent(data);
  return <Paper component="section" aria-label="Request and sign-in health" variant="outlined" sx={{ p: 2 }}>
    <Stack spacing={2}>
      <Typography variant="h6" component="h2">Requests & sign-ins</Typography>
      {!current && <Alert severity="warning">{data?.status === 'disabled' ? 'Not enabled.'
        : data?.status === 'unavailable' && data.failure ? failureText[data.failure]
        : data?.status === 'ready' && !failed ? 'Log readings are outdated.' : 'Log readings are unavailable.'} Current request health is not verified.</Alert>}
      {data?.status === 'ready' && <>
        <Typography variant="body2" color="text.secondary">Five-minute window ending {observation(data.window_end)}. Logs allow one minute for ingestion.</Typography>
        <TableContainer><Table size="small" aria-label="Server request outcomes" sx={{ minWidth: 600 }}>
          <TableHead><TableRow><TableCell>Service</TableCell><TableCell>Result</TableCell><TableCell align="right">Successful</TableCell><TableCell align="right">Rejected</TableCell><TableCell align="right">Rate limited</TableCell><TableCell align="right">Server errors</TableCell></TableRow></TableHead>
          <TableBody>{(Object.entries(serverLanes) as [ServerLane, string][]).map(([lane, label]) => {
            const rows = data.rows.filter(row => row.lane === lane);
            const count = (outcome: string) => rows.find(row => row.outcome === outcome)?.count ?? 0;
            const unrecovered = data.history.some(row => row.lane === lane && !row.recovered_at);
            return <TableRow key={lane}><TableCell component="th" scope="row">{label}</TableCell>
              <TableCell>{!current ? 'Not verified' : count('failed') || count('throttled') ? 'Needs review' : unrecovered ? 'No recovery observed' : !rows.length ? 'No recorded requests' : count('unknown') ? 'Incomplete logs' : count('rejected') ? 'Rejected requests' : 'No errors observed'}</TableCell>
              {['success', 'rejected', 'throttled', 'failed'].map(outcome => <TableCell key={outcome} align="right">{rows.length ? count(outcome) : '—'}</TableCell>)}
            </TableRow>;
          })}</TableBody>
        </Table></TableContainer>
      </>}
      <Typography variant="body2" color="text.secondary">Rejected requests are not necessarily an outage. API gateway logs exclude Worker cache hits and requests that never reached the server.</Typography>
      {!!data?.history?.length && <>
        <Typography component="h3" variant="subtitle1">Latest failure & recovery</Typography>
        {data.history.map(row => <Stack key={row.lane} spacing={0.5}>
          <Typography sx={{ fontWeight: 600 }}>{serverLanes[row.lane]} · {row.recovered_at ? 'Recovery observed' : 'No recovery observed'}</Typography>
          <Typography variant="body2">Failed {observation(row.failed_at)} · Last failure {observation(row.last_failed_at)}</Typography>
          {row.recovered_at && <Typography variant="body2">Recovered {observation(row.recovered_at)}</Typography>}
        </Stack>)}
      </>}
    </Stack>
  </Paper>;
}
