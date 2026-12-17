import { useState } from 'react';
import {
  Alert,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material';
import type { PlatformIncidents } from '../../../../packages/portal-data/src/platform-incidents';
import { progressFresh } from '../../../../packages/portal-data/src/platform-progress';
import { observation } from '../connected/OperationsTables';
import { phaseNames } from '../../../../packages/portal-data/src/workflow-health';

const signals = {
  current_doji: 'Latest Doji',
  next_doji: 'Next Doji',
  readiness_read: 'Readiness monitoring',
  cleanup_read: 'Cleanup monitoring',
  cleanup_run: 'Cleanup run',
};
const reasons = {
  invalid_schedule: 'Scheduled time needs correction',
  invalid_participation_window: 'Participation window needs correction',
  invalid_poll_options: 'Poll choices need correction',
  poll_card_unavailable: 'Live poll card unavailable',
  awaiting_activation: 'Activation not observed',
  awaiting_close: 'Close not observed',
  readiness_unavailable: 'Readiness check unavailable',
  cleanup_unavailable: 'Cleanup check unavailable',
  cleanup_failed: 'Cleanup attempt failed',
};
export function PlatformHealthIncidents({
  data,
  failed,
}: {
  data: PlatformIncidents | undefined;
  failed: boolean;
}) {
  const [page, setPage] = useState(0),
    [size, setSize] = useState(5);
  const ready = data?.status === 'ready';
  const fresh = !failed && ready && progressFresh(data.observed_at);
  const rows = ready ? data.incidents : [];
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / size) - 1));
  return (
    <Paper
      variant="outlined"
      component="section"
      aria-label="Readiness and cleanup incidents"
      sx={{ p: 2 }}
    >
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          Readiness &amp; cleanup incidents
        </Typography>
        {!fresh && (
          <Alert severity="warning">
            {data?.status === 'disabled'
              ? 'Tracking is not enabled.'
              : ready && !failed
                ? 'Reading outdated. Recovery is not verified.'
                : 'Incident tracking unavailable. Recovery is not verified.'}
          </Alert>
        )}
        {ready && (
          <>
            <Typography variant="body2" color="text.secondary">
              {fresh ? `${data.open_signals.length} unresolved` : 'Last recorded history'} · Open
              and recent incidents (up to 25) · Checked {observation(data.observed_at)}
            </Typography>
            {rows.length ? (
              <>
                <TableContainer>
                  <Table size="small" aria-label="Readiness and cleanup incident history">
                    <TableHead>
                      <TableRow>
                        <TableCell>Check</TableCell>
                        <TableCell>What happened</TableCell>
                        <TableCell>First observed</TableCell>
                        <TableCell>Outcome</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.slice(current * size, (current + 1) * size).map((row) => (
                        <TableRow key={row.id}>
                          <TableCell component="th" scope="row">
                            {signals[row.signal]}
                          </TableCell>
                          <TableCell>
                            {reasons[row.reason]}
                            {row.phase ? ` · ${phaseNames[row.phase]}` : ''}
                          </TableCell>
                          <TableCell>{observation(row.opened_at)}</TableCell>
                          <TableCell>
                            {row.ended_reason === 'recovered'
                              ? `Recovered ${observation(row.ended_at)}`
                              : row.ended_reason === 'superseded'
                                ? 'Check changed; recovery not confirmed'
                                : 'Unresolved'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
                <TablePagination
                  component="div"
                  count={rows.length}
                  page={current}
                  rowsPerPage={size}
                  rowsPerPageOptions={[5, 10, 20]}
                  onPageChange={(_, value) => setPage(value)}
                  onRowsPerPageChange={(event) => {
                    setSize(Number(event.target.value));
                    setPage(0);
                  }}
                />
              </>
            ) : (
              <Typography>No readiness or cleanup incidents recorded.</Typography>
            )}
          </>
        )}
      </Stack>
    </Paper>
  );
}
