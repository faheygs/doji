import { lazy, Suspense } from 'react';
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
  const count = (status: string) =>
    !permitted || query.isError
      ? 'Unavailable'
      : query.isPending
        ? 'Loading…'
        : rows.filter((row) => row.status === status).length;
  const failure = !permitted
    ? 'Access-management permission required.'
    : query.isError
      ? 'The Staging employee read failed.'
      : undefined;
  return (
      <Stack spacing={3}>
        <PortalWelcome
          name={controller.getSnapshot().operator?.display_name ?? 'Employee'}
          label="Administration overview"
          description="Keep your platform in view and your team's access in order."
        />
        {failure && <Alert severity="warning">{failure}</Alert>}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3,minmax(0,1fr))' },
            gap: 2,
          }}
        >
          <Section title="Active employees">
            <Typography variant="h3">{count('active')}</Typography>
            <Typography color="text.secondary">In the authorized Staging directory</Typography>
          </Section>
          <Section title="Preparing access">
            <Typography variant="h3">{count('pending')}</Typography>
            <Typography color="text.secondary">
              Pending employees · Onboarding readiness unavailable
            </Typography>
          </Section>
          <Section title="Live health">
            <Typography color="text.secondary">
              Open the health view for current authorized observations.
            </Typography>
            <Button component={Link} to="/administration/health" variant="outlined" sx={{ mt: 2 }}>
              View platform health
            </Button>
          </Section>
        </Box>
        <Section title="Access preparation">
          <Typography sx={{ mb: 2 }}>
            Review existing employee access. Onboarding and start-time activation remain separate.
          </Typography>
          <Button component={Link} to="/administration/access" variant="outlined">
            Review access & groups
          </Button>
        </Section>
        <Section title="Platform observations">
          <Typography sx={{ mb: 2 }}>
            Source observations, their freshness and gaps in coverage.
          </Typography>
          <Button component={Link} to="/administration/health" variant="outlined">
            View platform health
          </Button>
        </Section>
      </Stack>
    );
}
