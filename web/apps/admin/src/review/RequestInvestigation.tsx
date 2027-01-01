import { Fragment, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Alert, Button, Collapse, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Typography } from '@mui/material';
import { investigationCurrent, operationName, issueNames, stageNames, type RequestInvestigation as Investigation, type RequestInvestigationRow } from '../../../../packages/portal-data/src/request-investigation';
import { observation } from '../connected/OperationsTables';

function Timings({ row }: { row: RequestInvestigationRow }) {
  return <Stack spacing={1}>
    {row.stages.map(s => <Typography key={s.stage} variant="body2">{stageNames[s.stage]} · {s.count} failed / rate-limited</Typography>)}
    <Typography variant="body2">{row.successes} successful · {row.rejected} rejected · {row.throttled} rate limited · {row.unknown} unclassified</Typography>
    {row.kind === 'commands' && <><Typography variant="body2">Longest backend request: {row.backend_max_ms === null ? 'Not measured' : `${row.backend_max_ms} ms`} · Longest realtime wake: {row.wake_max_ms === null ? 'Not measured' : `${row.wake_max_ms} ms`}</Typography>
      {!!row.relay_delays && <Alert severity="warning">{row.relay_delays} committed request(s) needed the fallback realtime wake. This does not mean the change failed.</Alert>}
      <Typography variant="caption" color="text.secondary">Separate maxima may come from different requests. Backend time includes transport and response reading, not just database execution.</Typography></>}
  </Stack>;
}
export function RequestInvestigation({ data, failed }: { data: Investigation | undefined; failed: boolean }) {
  const [selected, setSelected] = useState<string | null>(null), [page, setPage] = useState(0), [size, setSize] = useState(20);
  const current = !failed && investigationCurrent(data), rows = data?.rows ?? [], history = data?.history ?? [];
  const boundedPage = Math.min(page, Math.max(0, Math.ceil(rows.length / size) - 1));
  return <Paper component="section" aria-label="Slow and failed request investigation" variant="outlined" sx={{ p: 2, minWidth: 0, overflowWrap: 'anywhere' }}><Stack spacing={2}>
    <Typography component="h2" variant="h6">Slow & failed requests</Typography>
    {!current && <Alert severity="warning">{data?.status === 'disabled' ? 'Investigation is not enabled.' : data?.failure === 'access_denied'
      ? 'Log access was denied. Check the Staging read token.' : data?.failure === 'configuration' ? 'The investigation read token is not configured.' : data?.status === 'ready' ? 'These readings are outdated.' : 'Request investigation is unavailable.'} Current request health is not verified.</Alert>}
    {data?.status === 'ready' && <><Typography variant="body2" color="text.secondary">Five-minute window ending {observation(data.window_end)}. Slow means at least one measured request took 1.5 seconds or more; this is a review threshold, not an outage.</Typography>
      {!rows.length ? <Typography>No recorded operations in this window. Earlier problems remain open until recovery is observed.</Typography> : <>
        <TableContainer><Table size="small" aria-label="Request operations" sx={{ minWidth: 650 }}><TableHead><TableRow>
          {['Operation', 'Result', 'Requests', 'Average', 'Slowest', 'Failed', 'Details'].map(label => <TableCell key={label}>{label}</TableCell>)}
        </TableRow></TableHead><TableBody>{rows.slice(boundedPage * size, (boundedPage + 1) * size).map(row => {
          const key = `${row.kind}:${row.operation}`, name = operationName(row.kind, row.operation), open = selected === key;
          const unresolved = history.some(h => h.kind === row.kind && h.operation === row.operation && !h.recovered_at);
          return <Fragment key={key}><TableRow><TableCell component="th" scope="row">{name}</TableCell>
            <TableCell>{!current ? 'Not verified' : row.errors || row.throttled ? 'Needs review' : row.max_ms >= 1500 ? 'Slow' : row.relay_delays ? 'Wake delayed' : row.unknown ? 'Incomplete logs' : unresolved ? 'No recovery observed' : row.successes ? 'No problems observed' : 'Rejected only'}</TableCell>
            <TableCell>{row.count}</TableCell><TableCell>{Math.round(row.total_ms / row.count)} ms</TableCell><TableCell>{row.max_ms} ms</TableCell><TableCell>{row.errors}</TableCell>
            <TableCell><Button size="small" aria-label={`${open ? 'Hide' : 'Inspect'} ${name}`} aria-expanded={open} aria-controls={`request-${key}`} onClick={() => setSelected(open ? null : key)}>{open ? 'Hide' : 'Inspect'}</Button></TableCell>
          </TableRow><TableRow><TableCell colSpan={7} sx={{ py: 0 }}><Collapse in={open} id={`request-${key}`}><Stack sx={{ py: 2 }}><Timings row={row} /></Stack></Collapse></TableCell></TableRow></Fragment>;
        })}</TableBody></Table></TableContainer>
        <TablePagination component="div" count={rows.length} page={boundedPage} rowsPerPage={size} rowsPerPageOptions={[10, 20]}
          onPageChange={(_e, value) => setPage(value)} onRowsPerPageChange={e => { setSize(Number(e.target.value)); setPage(0); }} />
      </>}</>}
    {!!history.length && <Accordion disableGutters variant="outlined"><AccordionSummary aria-controls="request-history" id="request-history-heading" expandIcon={<span aria-hidden="true">⌄</span>}>Failure & recovery history ({history.length}{data?.history_limited ? '+' : ''})</AccordionSummary>
      <AccordionDetails id="request-history"><Stack spacing={2}>{history.map(item => <Paper variant="outlined" key={`${item.kind}:${item.operation}:${item.issue}`} sx={{ p: 2 }}>
        <Stack spacing={1}><Typography sx={{ fontWeight: 600 }}>{operationName(item.kind, item.operation)}{item.kind !== 'collector' && ` · ${issueNames[item.issue]}`}</Typography>
          <Typography variant="body2" color={item.recovered_at ? 'text.secondary' : 'warning.main'}>{item.recovered_at ? `Recovery observed ${observation(item.recovered_at)}` : 'No recovery observed'}</Typography>
          <Typography variant="body2">First observed {observation(item.failed_at)} · Last observed {observation(item.last_failed_at)}</Typography>
          {item.evidence && <Timings row={item.evidence} />}
          {item.recovery && <Typography variant="body2">Recovery window: {item.recovery.successes} successful · slowest {item.recovery.max_ms} ms</Typography>}
        </Stack></Paper>)}</Stack></AccordionDetails></Accordion>}
    <Typography variant="caption" color="text.secondary">Logged, routed reads and forwarded commands only—not every incoming request. No traffic is not recovery. History keeps the latest episode per operation and issue; times identify observation windows, not individual requests.</Typography>
  </Stack></Paper>;
}
