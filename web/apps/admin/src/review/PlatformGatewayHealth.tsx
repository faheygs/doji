import { Alert, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { gatewayCurrent, gatewayLabels, type GatewayHealth } from '../../../../packages/portal-data/src/gateway-health';
import { observation } from '../connected/OperationsTables';

export function PlatformGatewayHealth({ data, failed }: { data: GatewayHealth | undefined; failed: boolean }) {
  const current = !failed && gatewayCurrent(data);
  return <Paper component="section" aria-label="Request speed and gateway health" variant="outlined" sx={{ p: 2, minWidth: 0, overflowWrap: 'anywhere' }}><Stack spacing={2}>
    <Typography component="h2" variant="h6">Request speed & gateway health</Typography>
    {!current && <Alert severity="warning">{data?.status === 'disabled' ? 'Not enabled.' : data?.failure === 'access_denied'
      ? 'Log access was denied. Check the Staging token and its expiry.' : data?.status === 'ready' ? 'Gateway readings are outdated.' : 'Gateway readings are unavailable.'} Current health is not verified.</Alert>}
    {data?.status === 'ready' && <>
      <Typography variant="body2" color="text.secondary">Five-minute window ending {observation(data.window_end)}. One minute allowed for log ingestion.</Typography>
      <TableContainer><Table size="small" aria-label="Gateway measurements" sx={{ minWidth: 650 }}>
        <TableHead><TableRow>{['Service', 'Result', 'Requests', 'Average', 'Maximum', 'Errors', 'Rejected', 'Rate limited', 'Cache hits / misses'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>{data.rows.map(row => <TableRow key={row.lane}>
          <TableCell component="th" scope="row">{gatewayLabels[row.lane]}</TableCell>
          <TableCell>{!current ? 'Not verified' : row.errors || row.throttled ? 'Needs review' : data.history.some(item => item.lane === row.lane && !item.recovered_at) ? 'No recovery observed' : !row.count ? 'No recorded requests' : row.unknown ? 'Incomplete logs' : 'No errors observed'}</TableCell>
          <TableCell>{row.count}</TableCell><TableCell>{row.average_ms === null ? '—' : `${row.average_ms} ms`}</TableCell><TableCell>{row.max_ms === null ? '—' : `${row.max_ms} ms`}</TableCell>
          <TableCell>{row.errors}</TableCell><TableCell>{row.rejected}</TableCell><TableCell>{row.throttled}</TableCell><TableCell>{row.lane === 'reads' ? `${row.hits} / ${row.misses}` : '—'}</TableCell>
        </TableRow>)}</TableBody></Table></TableContainer>
    </>}
    <Typography variant="body2" color="text.secondary">Worker duration includes server-side work, not phone/network time. Cached reads overlap Worker requests; do not add the counts. No traffic is not proof of recovery.</Typography>
    {!!data?.history?.length && <><Typography component="h3" variant="subtitle1">Latest failure & recovery</Typography>
      {data.history.map(item => <Typography key={item.lane} variant="body2">{gatewayLabels[item.lane]} · {item.recovered_at ? `Recovery observed ${observation(item.recovered_at)}` : 'No recovery observed'} · Failure observed {observation(item.last_failed_at)}</Typography>)}
    </>}
  </Stack></Paper>;
}
