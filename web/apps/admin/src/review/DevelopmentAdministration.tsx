import { lazy, Suspense, useSyncExternalStore } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Section } from '../workspace/RecordPrimitives';
import { PortalWelcome } from '../workspace/PortalWelcome';
import { useDevelopmentTeam } from './DevelopmentPeople';
import { DevelopmentHealth } from './DevelopmentHealth';
const AdministrationAccess = lazy(() => import('./AdministrationAccess').then(module => ({ default: module.AdministrationAccess })));

export function DevelopmentAdministration({
  controller,
}: {
  controller: EmployeeSessionController;
}) {
  const { pathname } = useLocation();
  if (pathname === '/administration/health') return <DevelopmentHealth controller={controller} />;
  if (pathname === '/administration/access' || pathname.startsWith('/administration/access/')) return <Suspense fallback={<Typography role="status">Loading access management…</Typography>}><AdministrationAccess controller={controller} /></Suspense>;
  return <AdministrationContent controller={controller} />;
}
function AdministrationContent({
  controller,
}: {
  controller: EmployeeSessionController;
}) {
  const { query, rows, permitted } = useDevelopmentTeam(controller);
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const healthPermitted = state.operator?.capabilities.operations_read === true;
  return (
      <Stack spacing={3}>
        <PortalWelcome
          name={state.operator?.display_name ?? 'Employee'}
          label="Administration overview"
          description="Keep your platform in view and your team's access in order."
        />
        {!permitted && !healthPermitted && <Alert severity="info">Administration access is unavailable.</Alert>}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2,minmax(0,1fr))' },
            gap: 2,
          }}
        >
          {permitted && <Section title="Access & groups">
            <Stack spacing={2}>
              <Typography color="text.secondary">Manage employee access and group membership.</Typography>
              {query.isError ? <Alert severity="warning" action={<Button color="inherit" onClick={() => void query.refetch()}>Retry</Button>}>Employee counts are unavailable.</Alert>
                : query.fetchStatus === 'paused' ? <Typography role="status">You’re offline. Employee counts are unavailable.</Typography>
                : query.isPending ? <Typography role="status">Loading employees…</Typography>
                : <Box>
                  <Typography>{rows.filter(row => row.status === 'active').length} active · {rows.filter(row => row.status === 'pending').length} pending · {rows.filter(row => row.status === 'disabled').length} disabled</Typography>
                  <Typography variant="caption" color="text.secondary">In the returned directory, limited to 100 employees. Not a whole-team total.</Typography>
                </Box>}
              <Button component={Link} to="/administration/access" variant="outlined" sx={{ alignSelf: 'flex-start' }}>Manage access & groups</Button>
            </Stack>
          </Section>}
          {healthPermitted && <Section title="Platform health">
            <Stack spacing={2}>
              <Typography color="text.secondary">Review app issues, service readings and recovery history.</Typography>
              <Button component={Link} to="/administration/health" variant="outlined" sx={{ alignSelf: 'flex-start' }}>View platform health</Button>
            </Stack>
          </Section>}
        </Box>
      </Stack>
    );
}
