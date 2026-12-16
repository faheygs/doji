import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CardActionArea,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readEmployeeOverview } from '@doji/portal-data/employee-queues';
import { PortalWelcome } from '../workspace/PortalWelcome';
import { workspaces } from '../workspace/navigation';

export function DevelopmentDomainOverview({
  controller,
  area,
}: {
  controller: EmployeeSessionController;
  area: 'hr' | 'business';
}) {
  const state = controller.getSnapshot();
  const permitted = area === 'business' && state.operator?.capabilities.business_read === true;
  const query = useQuery({
    queryKey: state.session
      ? portalKey(state.session, 'work', { area: 'overview', workspace: area })
      : ['denied-overview'],
    enabled: permitted && !!state.session,
    queryFn: ({ signal }) => readEmployeeOverview(controller, signal, 'business'),
  });
  const rows = query.isError ? [] : (query.data?.items ?? []);
  const known = permitted && query.isSuccess && !query.isError;
  const title = workspaces[area].name;
  const counts = [
    rows.filter((row) => row.assigned_to === state.operator?.user_id).length,
    rows.filter((row) => !row.assigned_to).length,
    rows.filter((row) => row.due_at && Date.parse(row.due_at) < Date.now()).length,
  ];
  return (
    <Stack spacing={3}>
      <PortalWelcome
        name={state.operator?.display_name ?? 'Employee'}
        label={title + ' overview'}
        description="Your assignments and the work waiting for an owner."
      />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3,minmax(0,1fr))' },
          gap: 2,
        }}
      >
        {['Assigned to you', 'Unassigned', 'Overdue'].map((label, index) => (
          <Paper key={label} variant="outlined">
            <CardActionArea
              component={Link}
              to={'/' + area + (index === 0 ? '/my-work' : '/work')}
              sx={{ p: 3 }}
            >
              <Typography sx={{ fontWeight: 650 }}>{label}</Typography>
              <Typography
                variant="h3"
                sx={{ color: index === 2 ? 'error.main' : 'secondary.main', my: 1 }}
              >
                {known
                  ? counts[index] + (query.data?.next_cursor ? '+' : '')
                  : permitted && query.isPending
                    ? 'Loading…'
                    : 'Unavailable'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {known ? 'In the authorized work snapshot' : 'No connected work count'}
              </Typography>
            </CardActionArea>
          </Paper>
        ))}
      </Box>
      <Paper variant="outlined">
        <Box sx={{ p: 3 }}>
          <Typography component="h2" variant="h6">
            Work in view
          </Typography>
          <Typography color="text.secondary">
            Oldest open records in the authorized snapshot
          </Typography>
        </Box>
        <Divider />
        {known ? (
          rows.length ? (
            rows.slice(0, 5).map((row) => (
              <CardActionArea
                key={row.key}
                component={Link}
                to={'/business/work/business_application/' + row.id}
                sx={{ p: 3, borderBottom: 1, borderColor: 'divider' }}
              >
                <Typography>{row.subject}</Typography>
                <Typography color="text.secondary">
                  {row.due_at ? new Date(row.due_at).toLocaleString() : 'No target supplied'}
                </Typography>
              </CardActionArea>
            ))
          ) : (
            <Typography sx={{ p: 3 }}>No open business applications in this snapshot.</Typography>
          )
        ) : (
          <Alert severity="info" sx={{ m: 3 }}>
            {area === 'hr'
              ? 'HR work records and review targets are not connected.'
              : !permitted
                ? 'Business permission required.'
                : query.isError
                  ? 'Staging work read failed.'
                  : 'Loading Staging work…'}
          </Alert>
        )}
        <Stack direction="row" sx={{ p: 2, justifyContent: 'space-between' }}>
          <Typography color="text.secondary">Within {title}</Typography>
          <Button component={Link} to={'/' + area + '/work'} variant="outlined">
            View all records
          </Button>
        </Stack>
      </Paper>
      {area === 'hr' && (
        <Button
          component={Link}
          to="/hr/onboarding"
          variant="outlined"
          sx={{ alignSelf: 'flex-start' }}
        >
          View onboarding
        </Button>
      )}
    </Stack>
  );
}
