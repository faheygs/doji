import { useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import { portalKey } from '@doji/portal-data';
import { readModerationOverview } from './moderation-overview';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { ModerationWelcome, OverviewCard } from '../workspace/OverviewPresentation';

export function DevelopmentOverview({ controller }: { controller: EmployeeSessionController }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const allowed = !!state.session && state.operator?.capabilities.moderation_read === true;
  const query = useQuery({
    queryKey: state.session
      ? portalKey(state.session, 'work', { area: 'overview-v2', workspace: 'moderation' })
      : ['denied'],
    enabled: allowed,
    refetchOnMount: 'always',
    queryFn: ({ signal }) => readModerationOverview(controller, signal),
  });
  const data = allowed && !query.isError ? query.data : undefined;
  const mine = data
    ? Object.values(data.counts).reduce((total, item) => total + item.mine, data.ideas?.mine ?? 0)
    : 0;
  const first = data?.urgent[0];
  const ready = allowed && !query.isPending && !query.isError;
  const count = (value: number) =>
    !allowed ? (
      'Unavailable'
    ) : query.isPending ? (
      <CircularProgress size={24} aria-label="Loading overview" />
    ) : query.isError ? (
      'Unavailable'
    ) : (
      value
    );
  return (
    <Stack spacing={2}>
      <ModerationWelcome name={state.operator?.display_name ?? 'Employee'} />
      {!allowed && <Alert severity="warning">Moderation overview permission required.</Alert>}
      {query.isError && (
        <Alert
          severity="error"
          action={<Button onClick={() => void query.refetch()}>Retry</Button>}
        >
          Work overview unavailable.
        </Alert>
      )}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
          gap: 2,
        }}
      >
        <OverviewCard title="My work" icon={<AssignmentOutlined />} accent="secondary">
          <Typography variant="h4" component="p" sx={{ mt: 2 }}>
            {count(mine)}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Your open assignments in standard queues and submitted Dojis.
          </Typography>
          <Box sx={{ mt: 'auto', pt: 2 }}>
            <Button component="a" href="#/moderation/my-work" variant="contained">
              Open my work
            </Button>
          </Box>
        </OverviewCard>
        <OverviewCard title="Reports" icon={<ShieldOutlined />} accent="primary">
          <Typography variant="h4" component="p" sx={{ mt: 2 }}>
            {count(data?.counts.report.total ?? 0)}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Open reports in the standard queue.
          </Typography>
          <Box sx={{ mt: 'auto', pt: 2 }}>
            <Button component="a" href="#/moderation/reports" variant="outlined">
              View reports
            </Button>
          </Box>
        </OverviewCard>
        <OverviewCard title="Submitted Dojis" icon={<LightbulbOutlined />} accent="secondary">
          <Typography variant="h4" component="p" sx={{ mt: 2 }}>
            {data?.ideas === null ? 'Unavailable' : count(data?.ideas?.total ?? 0)}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Submitted Dojis awaiting a decision.
          </Typography>
          <Box sx={{ mt: 'auto', pt: 2 }}>
            <Button component="a" href="#/moderation/submitted-dojis" variant="outlined">
              View submitted Dojis
            </Button>
          </Box>
        </OverviewCard>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 2fr) minmax(0, 1fr)' },
          gap: 2,
        }}
      >
        <OverviewCard
          title="Unassigned and time-sensitive"
          icon={<AccessTimeRounded />}
          accent="warning"
          compact
        >
          <Typography sx={{ mt: 1.5 }}>
            {ready
              ? data?.urgent_count
                ? `${data.urgent_count} reports or removal requests need an owner.`
                : 'No unassigned reports or removal requests due soon.'
              : 'Review targets unavailable until the overview loads.'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Overdue or due within 2 hours.
          </Typography>
          {first && (
            <Typography sx={{ mt: 1 }}>
              Earliest target: {new Date(first.due_at!).toLocaleString()}
            </Typography>
          )}
          <Box sx={{ mt: 'auto', pt: 2 }}>
            <Button
              component="a"
              variant="outlined"
              href={
                first
                  ? (first.kind === 'external_intake'
                      ? '#/moderation/removal-requests/external_intake/'
                      : '#/moderation/reports/') + first.id
                  : '#/moderation/reports'
              }
            >
              {first ? 'Open next review' : 'View reports'}
            </Button>
          </Box>
        </OverviewCard>
        <OverviewCard title="Removal requests" icon={<ShieldOutlined />} accent="primary" compact>
          <Typography variant="h4" component="p" sx={{ mt: 1.5 }}>
            {count(data?.counts.external_intake.total ?? 0)}
          </Typography>
          <Typography sx={{ mt: 1.5 }}>Open removal requests in the standard queue.</Typography>
          <Box sx={{ mt: 'auto', pt: 2 }}>
            <Button component="a" href="#/moderation/removal-requests" variant="outlined">
              View removal requests
            </Button>
          </Box>
        </OverviewCard>
      </Box>
      <Typography variant="caption" color="text.secondary">
        Standard queues and authorized submitted Dojis. Restricted safety work is available in its
        dedicated queue.
      </Typography>
    </Stack>
  );
}
