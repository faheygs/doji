import { useMemo, useState } from 'react';
import { Alert, Box, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Heading, Section } from './Patterns';
import type { GridColDef } from '@mui/x-data-grid';
import { RecordGrid } from './RecordGrid';

const coverageColumns: GridColDef[] = [
  { field: 'name', headerName: 'Workflow', rowHeader: true, flex: 1 },
  { field: 'evidence', headerName: 'Evidence', flex: 1 },
  { field: 'meaning', headerName: 'Interpretation', flex: 1 },
];
const samples = (
  [
    ['Activation & closing', 'Stored server observation', 'Sample observation only'],
    ['Submission & feed', 'Partial device reporting', 'Not authoritative completion counts'],
    ['Notifications', 'Provider acceptance', 'Acceptance does not prove delivery'],
    ['Incidents & recovery', 'Limited reconciliation', 'History is not complete'],
  ] as const
).map(([name, evidence, meaning], id) => ({ id, name, evidence, meaning }));

export function Health() {
  const [scenario, setScenario] = useState('limited');

  const unavailable = scenario === 'unavailable';
  const rows = useMemo(
    () =>
      samples.map((row) => ({
        ...row,
        evidence: unavailable ? 'Unavailable' : row.evidence,
      })),
    [unavailable],
  );
  return (
    <Stack
      data-table-page
      spacing={3}
      sx={{ height: '100%', minHeight: 0, '& > :first-of-type': { flexShrink: 0 } }}
    >
      <Heading
        title="Platform health"
        description="What is observed, how fresh it is, and what is not measured."
        action={
          <TextField
            select
            size="small"
            label="Sample state"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="limited">Limited coverage</MenuItem>
            <MenuItem value="stale">Stale observations</MenuItem>
            <MenuItem value="unavailable">Unavailable</MenuItem>
          </TextField>
        }
      />

      <Box sx={{ display: 'flex', gap: 3, flex: 1, minHeight: 0 }}>
        <Box
          component="aside"
          aria-label="Health summary"
          tabIndex={0}
          sx={{ width: 280, flexShrink: 0, minHeight: 0, overflow: 'auto' }}
        >
          <Stack spacing={2}>
            <Alert severity={unavailable ? 'error' : 'warning'}>
              {unavailable
                ? 'Health data unavailable. No success or failure conclusion can be drawn.'
                : scenario === 'stale'
                  ? 'Observations are stale. Last-known values do not establish current health.'
                  : 'Observed services are responding in this fixture. Coverage is incomplete; this is not a platform-wide all-clear.'}
            </Alert>
            {['Doji delivery', 'Employee portal', 'Independent monitor'].map((title, i) => (
              <Section key={title} title={title}>
                <Chip
                  variant="outlined"
                  color={unavailable ? 'error' : 'default'}
                  label={
                    unavailable
                      ? 'Unavailable'
                      : scenario === 'stale'
                        ? 'Stale'
                        : i === 2
                          ? 'Not observed'
                          : 'Observed'
                  }
                />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                  {unavailable ? 'Source read did not succeed' : 'Sample source timestamp: 9:42 AM'}
                  <br />
                  {i === 2 ? 'Independent evidence required' : 'Stored observation · Synthetic'}
                </Typography>
              </Section>
            ))}
            <Section title="Incident history">
              <Typography>No incident query is performed in this preview.</Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Missing history is not the same as no incidents. Seven workflow measurement gaps,
                durable incident reconciliation and independent heartbeat coverage remain separate
                qualification work.
              </Typography>
            </Section>
          </Stack>
        </Box>
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <RecordGrid label="Sample workflow coverage" columns={coverageColumns} rows={rows} />
        </Box>
      </Box>
    </Stack>
  );
}
