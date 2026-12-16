import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { useEmployeeHealth } from '../connected/useEmployeeHealth';
import { Heading, Section } from '../workspace/RecordPrimitives';
import { RecordGrid } from '../workspace/RecordGrid';

const columns = [
  { field: 'name', headerName: 'Workflow', flex: 1, minWidth: 160 },
  { field: 'label', headerName: 'Evidence', flex: 1, minWidth: 140 },
  { field: 'detail', headerName: 'Interpretation', flex: 1, minWidth: 220 },
];
export function DevelopmentHealth({ controller }: { controller: EmployeeSessionController }) {
  const permitted = controller.getSnapshot().operator?.capabilities.operations_read === true;
  const { snapshot, data, assessment, refresh } = useEmployeeHealth(controller);
  const unavailable = !permitted
    ? 'Operations permission required.'
    : snapshot.isError
      ? 'Staging observations unavailable. No health conclusion can be drawn.'
      : undefined;
  return (
    <Stack data-table-page spacing={3}>
      <Heading
        title="Platform health"
        description="What is observed, how fresh it is, and what is not measured."
        action={
          <Button variant="outlined" disabled={!permitted || snapshot.isFetching} onClick={refresh}>
            Refresh
          </Button>
        }
      />
      <Box sx={{ display: 'flex', gap: 3, flex: 1, minHeight: 0 }}>
        <Box
          component="aside"
          aria-label="Health summary"
          sx={{ width: 280, flexShrink: 0, overflow: 'auto' }}
        >
          <Stack spacing={2}>
            <Alert severity={unavailable ? 'warning' : 'info'}>
              {unavailable ?? assessment.summary}
            </Alert>
            <Section title="Current observations">
              <Typography>{unavailable ? 'Unavailable' : assessment.title}</Typography>
              <Typography sx={{ mt: 2 }} color="text.secondary">
                {assessment.coverageLabel}
              </Typography>
            </Section>
            <Section title="Source time">
              <Typography>
                {data?.generated_at ? new Date(data.generated_at).toLocaleString() : 'Unavailable'}
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                Stored source observations. Loading this page does not make old observations
                current.
              </Typography>
            </Section>
            <Section title="Incident history">
              <Typography>
                Workflow signals are not a complete incident history or proof of phone delivery.
              </Typography>
            </Section>
          </Stack>
        </Box>
        <RecordGrid
          label="Workflow coverage"
          rows={
            unavailable || !data
              ? []
              : assessment.signals.map((signal) => ({ ...signal, id: signal.name }))
          }
          columns={columns}
          loading={permitted && (snapshot.isPending || snapshot.isFetching)}
          unavailable={!permitted ? unavailable : undefined}
          error={permitted && snapshot.isError && !snapshot.isFetching ? unavailable : undefined}
          paused={permitted && snapshot.fetchStatus === 'paused'}
          onRetry={refresh}
          emptyTitle="No workflow observations"
          emptyDescription="No observations were returned. This does not establish that the platform is healthy."
        />
      </Box>
    </Stack>
  );
}
