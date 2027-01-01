import { useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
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
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  completionReasons,
  type CompletionInvestigation as History,
} from '../../../../packages/portal-data/src/completion-investigation';
import type { CompletionHealth } from '../../../../packages/portal-data/src/completion-health';
import { progressFresh } from '../../../../packages/portal-data/src/platform-progress';
import { observation } from '../connected/OperationsTables';
import { CompletionRecordEvidence } from './CompletionRecordEvidence';

export function CompletionInvestigation({
  data,
  history,
  failed,
}: {
  data: CompletionHealth | undefined;
  history: History | undefined;
  failed: boolean;
}) {
  const [page, setPage] = useState(0),
    [size, setSize] = useState(5),
    [recordPage, setRecordPage] = useState(0),
    [recordSize, setRecordSize] = useState(20),
    [selected, setSelected] = useState<number | null>(null);
  const records =
    data?.status === 'ready' && data.records.status === 'ready' ? data.records.rows : null;
  const affected = records?.filter((row) => row.issues.length || row.outcome === 'unverified');
  const shownPage = Math.min(
    recordPage,
    Math.max(0, Math.ceil((affected?.length ?? 0) / recordSize) - 1),
  );
  const rows = history?.status === 'ready' ? history.incidents : [];
  const active = rows.find((row) => row.id === selected);
  const currentPage = Math.min(page, Math.max(0, Math.ceil(rows.length / size) - 1));
  const fresh = !failed && data?.status === 'ready' && progressFresh(data.observed_at);
  return (
    <Stack spacing={2}>
      <Accordion disableGutters>
        <AccordionSummary
          expandIcon={<ExpandMoreIcon />}
          aria-controls="completion-records"
          id="completion-records-heading"
        >
          <Typography>Affected records{affected ? ` (${affected.length})` : ''}</Typography>
        </AccordionSummary>
        <AccordionDetails id="completion-records">
          <Stack spacing={1}>
            {!fresh && <Alert severity="warning">Current record checks are not verified.</Alert>}
            {!affected ? (
              <Typography>Record details unavailable.</Typography>
            ) : affected.length === 0 ? (
              <Typography>No affected records in this sample.</Typography>
            ) : (
              affected
                .slice(shownPage * recordSize, shownPage * recordSize + recordSize)
                .map((row) => (
                  <Accordion
                    key={row.participant_id}
                    disableGutters
                    slotProps={{ transition: { unmountOnExit: true } }}
                  >
                    <AccordionSummary
                      expandIcon={<ExpandMoreIcon />}
                      aria-controls={`completion-${row.participant_id}`}
                      id={`completion-heading-${row.participant_id}`}
                    >
                      <Stack>
                        <Typography>
                          {row.issues.length
                            ? row.issues.map((issue) => completionReasons[issue]).join(' · ')
                            : 'Reward not verified'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Completion {row.participant_id}
                        </Typography>
                      </Stack>
                    </AccordionSummary>
                    <AccordionDetails id={`completion-${row.participant_id}`}>
                      <CompletionRecordEvidence
                        data={row}
                        event={data?.status === 'ready' ? data.event_id : ''}
                      />
                    </AccordionDetails>
                  </Accordion>
                ))
            )}
            {!!affected?.length && (
              <TablePagination
                component="div"
                count={affected.length}
                page={shownPage}
                rowsPerPage={recordSize}
                rowsPerPageOptions={[5, 10, 20]}
                onPageChange={(_, next) => setRecordPage(next)}
                onRowsPerPageChange={(event) => {
                  setRecordSize(Number(event.target.value));
                  setRecordPage(0);
                }}
              />
            )}
          </Stack>
        </AccordionDetails>
      </Accordion>
      <Accordion disableGutters>
        <AccordionSummary
          expandIcon={<ExpandMoreIcon />}
          aria-controls="completion-history"
          id="completion-history-heading"
        >
          <Typography>Failure &amp; recovery history</Typography>
        </AccordionSummary>
        <AccordionDetails id="completion-history">
          <Stack spacing={2}>
            {history?.status !== 'ready' ? (
              <Alert severity="warning">Investigation history unavailable.</Alert>
            ) : (
              <>
                {(failed || !progressFresh(history.observed_at)) && (
                  <Alert severity="warning">History is outdated. Recovery is not verified.</Alert>
                )}
                {history.limited && (
                  <Typography variant="body2">
                    Showing 25 unresolved and recent incidents. Additional history is retained.
                  </Typography>
                )}
                {!rows.length ? (
                  <Typography>No failures recorded since investigation tracking began.</Typography>
                ) : (
                  <>
                    <TableContainer>
                      <Table size="small" aria-label="Completion investigation history">
                        <TableHead>
                          <TableRow>
                            <TableCell>Issue</TableCell>
                            <TableCell>First seen</TableCell>
                            <TableCell>Last failed check</TableCell>
                            <TableCell>Recovery</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.slice(currentPage * size, currentPage * size + size).map((row) => (
                            <TableRow key={row.id} selected={selected === row.id}>
                              <TableCell>
                                <Button variant="text" color={selected === row.id ? 'inherit' : 'primary'} onClick={() => setSelected(row.id)}>
                                  {completionReasons[row.reason]}
                                </Button>
                              </TableCell>
                              <TableCell>{observation(row.opened_at)}</TableCell>
                              <TableCell>{observation(row.last_observed_at)}</TableCell>
                              <TableCell>
                                {row.recovered_at ? observation(row.recovered_at) : 'Not confirmed'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                    <TablePagination
                      component="div"
                      count={rows.length}
                      page={currentPage}
                      rowsPerPage={size}
                      rowsPerPageOptions={[5, 10, 20]}
                      onPageChange={(_, next) => setPage(next)}
                      onRowsPerPageChange={(event) => {
                        setSize(Number(event.target.value));
                        setPage(0);
                      }}
                    />
                    {active && (
                      <Stack spacing={2}>
                        <Stack
                          direction="row"
                          sx={{ justifyContent: 'space-between', alignItems: 'center' }}
                        >
                          <Typography variant="subtitle1" component="h3">
                            {completionReasons[active.reason]}
                          </Typography>
                          <Button onClick={() => setSelected(null)}>Close details</Button>
                        </Stack>
                        <Typography variant="subtitle2" component="p">
                          First failure · {observation(active.opened_at)}
                        </Typography>
                        <CompletionRecordEvidence data={active.first} event={active.event_id} />
                        {active.last_observed_at !== active.opened_at && (
                          <Accordion disableGutters>
                            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                              <Typography>
                                Last failed check · {observation(active.last_observed_at)}
                              </Typography>
                            </AccordionSummary>
                            <AccordionDetails>
                              <CompletionRecordEvidence
                                data={active.last}
                                event={active.event_id}
                              />
                            </AccordionDetails>
                          </Accordion>
                        )}
                        {active.recovery && (
                          <>
                            <Typography variant="subtitle2" component="p">
                              Recovery confirmed · {observation(active.recovered_at)}
                            </Typography>
                            <CompletionRecordEvidence
                              data={active.recovery}
                              event={active.event_id}
                            />
                          </>
                        )}
                      </Stack>
                    )}
                  </>
                )}
              </>
            )}
          </Stack>
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
}
