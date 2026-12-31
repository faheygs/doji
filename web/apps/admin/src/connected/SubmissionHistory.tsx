import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';

const phases: Partial<Record<string, string>> = {
  upload: 'Photo upload',
  submit: 'Submission',
  receipt: 'Submission receipt',
  feed: 'Feed display',
};
const outcomes: Partial<Record<string, string>> = { failed: 'Failed', confirmed: 'Successful response', rendered: 'Displayed' };
export function SubmissionHistory({
  data,
  focusJourney,
}: {
  data: EmployeeHealth['mobile_workflows']['submission_history'];
  focusJourney?: string | undefined;
}) {
  if (!data || data.status === 'disabled')
    return <Alert severity="info">Submission investigation is not enabled.</Alert>;
  if (data.status === 'unavailable')
    return (
      <Alert severity="warning">
        Submission history is unavailable. Failure and recovery could not be checked.
      </Alert>
    );
  return (
    <Stack sx={{ gap: 1 }}>
      <Typography component="h3" variant="h6">
        Submission failures and recovery
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Latest 25 device-reported attempts from the past 30 days. A recovered stage is not proof of
        server completion. Reports can be delayed or lost if the app closes.
      </Typography>
      {data.limited && (
        <Alert severity="info">
          Showing the latest retained attempts. This is not a complete failure count.
        </Alert>
      )}
      {!data.rows.length && (
        <Alert severity="info">
          No submission failure history received. This does not confirm that every submission
          succeeded.
        </Alert>
      )}
      {data.rows.map((row, index) => (
        <Accordion
          key={row.journey}
          defaultExpanded={row.journey === focusJourney}
          disableGutters
          slotProps={{ transition: { unmountOnExit: true }, heading: { component: 'h4' } }}
        >
          <AccordionSummary
            autoFocus={row.journey === focusJourney}
            expandIcon={<ExpandMoreIcon />}
            id={`submission-${index}-header`}
            aria-controls={`submission-${index}-content`}
          >
            <Stack sx={{ gap: 0.5 }}>
              <Typography component="span" sx={{ fontWeight: 600 }}>
                {phases[row.phase]} · {row.platform === 'ios' ? 'iOS' : 'Android'} ·{' '}
                {row.recovered_at ? 'Stage recovered' : 'No recovery reported'}
              </Typography>
              <Typography component="span" variant="body2" color="text.secondary">
                Failed {new Date(row.last_failed_at).toLocaleString()}
                {row.recovered_at
                  ? ` · Recovered ${new Date(row.recovered_at).toLocaleString()}`
                  : ''}
              </Typography>
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            <Stack sx={{ gap: 1 }}>
              {row.limited && (
                <Alert severity="info">
                  Part of this attempt’s history was omitted by reporting limits.
                </Alert>
              )}
              <Table size="small" aria-label={`${phases[row.phase]} attempt history`}>
                <TableHead>
                  <TableRow>
                    <TableCell>Device time</TableCell>
                    <TableCell>Stage</TableCell>
                    <TableCell>Result</TableCell>
                    <TableCell>Connection</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {row.events.map((event) => (
                    <TableRow key={event.sequence}>
                      <TableCell>{new Date(event.observedAt).toLocaleString()}</TableCell>
                      <TableCell>{phases[event.phase]}</TableCell>
                      <TableCell>{outcomes[event.outcome]}</TableCell>
                      <TableCell>
                        {event.offline ? 'Device reported offline' : 'No offline indication'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Typography variant="body2" color="text.secondary">
                Last received {new Date(row.received_at).toLocaleString()}
              </Typography>
            </Stack>
          </AccordionDetails>
        </Accordion>
      ))}
    </Stack>
  );
}
