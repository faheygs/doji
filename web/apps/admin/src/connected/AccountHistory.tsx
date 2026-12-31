import { Accordion, AccordionDetails, AccordionSummary, Alert, Stack, Table, TableBody, TableCell,
  TableHead, TableRow, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';

const phases: Record<string, string> = { sign_in: 'Sign in', sign_up: 'Create account',
  session_restore: 'Restore session', session_refresh: 'Renew session', profile_save: 'Save profile' };
const outcomes: Record<string, string> = { failed: 'Failed', unconfirmed: 'Result unconfirmed',
  confirmed: 'Confirmed', rejected: 'Rejected by validation or access rules', signed_out: 'No saved session', confirmation_needed: 'Account confirmation needed' };
export function AccountHistory({ data, focusJourney }: { data: EmployeeHealth['mobile_workflows']['account_history']; focusJourney?: string | undefined }) {
  if (!data || data.status === 'disabled') return <Alert severity="info">Account and profile monitoring is not enabled.</Alert>;
  if (data.status === 'unavailable') return <Alert severity="warning">Account and profile history could not be checked.</Alert>;
  return <Stack sx={{ gap: 1 }}>
    <Typography component="h3" variant="h6">Accounts and profile saves</Typography>
    <Typography variant="body2" color="text.secondary">
      Latest 25 attempts. Pre-login failures arrive after sign-in; missing reports do not prove health.
    </Typography>
    {data.limited && <Alert severity="info">Some history is outside the reporting limits.</Alert>}
    {!data.rows.length && <Alert severity="info">No account or profile observations received yet.</Alert>}
    {data.rows.map((row, index) => {
      const last = row.events.at(-1)!;
      const recovered = last.outcome === 'confirmed' && row.events.some(event => ['failed', 'unconfirmed'].includes(event.outcome));
      return <Accordion key={row.journey} defaultExpanded={row.journey === focusJourney} disableGutters slotProps={{ transition: { unmountOnExit: true }, heading: { component: 'h4' } }}>
        <AccordionSummary autoFocus={row.journey === focusJourney} expandIcon={<ExpandMoreIcon />} id={`account-${index}-header`} aria-controls={`account-${index}-content`}>
          <Stack sx={{ gap: 0.5 }}>
            <Typography component="span" sx={{ fontWeight: 600 }}>{phases[last.phase]} · {row.platform === 'ios' ? 'iOS' : 'Android'} · {recovered ? 'Recovered' : outcomes[last.outcome]}</Typography>
            <Typography component="span" variant="body2" color="text.secondary">{new Date(last.observedAt).toLocaleString()}</Typography>
          </Stack>
        </AccordionSummary>
        <AccordionDetails><Stack sx={{ gap: 1 }}>
          {row.limited && <Alert severity="info">This attempt’s history is incomplete.</Alert>}
          {last.outcome === 'unconfirmed' && <Alert severity="warning">An unconfirmed result does not prove the operation failed.</Alert>}
          <Table size="small" aria-label={`${phases[last.phase]} history`}>
            <TableHead><TableRow><TableCell>Device time</TableCell><TableCell>Result</TableCell><TableCell>Connection</TableCell></TableRow></TableHead>
            <TableBody>{row.events.map(event => <TableRow key={event.sequence}>
              <TableCell>{new Date(event.observedAt).toLocaleString()}</TableCell><TableCell>{outcomes[event.outcome]}</TableCell>
              <TableCell>{event.offline ? 'Device reported offline' : 'No offline indication'}</TableCell>
            </TableRow>)}</TableBody>
          </Table>
          <Typography variant="body2" color="text.secondary">Last received {new Date(row.received_at).toLocaleString()}</Typography>
        </Stack></AccordionDetails>
      </Accordion>;
    })}
  </Stack>;
}
