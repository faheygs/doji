import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Heading, Person, Section } from '../workspace/RecordPrimitives';
import { PortalWelcome } from '../workspace/PortalWelcome';
import { useDevelopmentTeam } from './DevelopmentPeople';
import { DevelopmentHealth } from './DevelopmentHealth';
import type { EmployeeRole } from '@doji/portal-data/employee-team';

const roleLabels: Record<EmployeeRole, string> = {
  super_admin: 'Super administrator',
  operations: 'Operations',
  moderator: 'Moderator',
  legal_reviewer: 'Legal reviewer',
  business_reviewer: 'Business reviewer',
};

export function DevelopmentAdministration({
  controller,
}: {
  controller: EmployeeSessionController;
}) {
  const { pathname } = useLocation();
  if (pathname === '/administration/health') return <DevelopmentHealth controller={controller} />;
  return <AdministrationContent controller={controller} access={pathname.endsWith('/access')} />;
}
function AdministrationContent({
  controller,
  access,
}: {
  controller: EmployeeSessionController;
  access: boolean;
}) {
  const { query, rows, permitted } = useDevelopmentTeam(controller);
  const [selected, setSelected] = useState('');
  const employee = rows.find((row) => row.id === selected);
  const ready = permitted && query.isSuccess && !query.isError;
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
  if (!access)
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
  return (
    <Stack spacing={3}>
      <Heading
        title="Access & groups"
        description="Access follows responsibility. Mailing groups never grant permissions."
      />
      {failure && <Alert severity="warning">{failure}</Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
        <Section title="Employee access">
          <Stack spacing={2.5}>
            <TextField
              select
              label="Employee"
              value={selected}
              disabled={!ready}
              onChange={(event) => setSelected(event.target.value)}
            >
              <MenuItem value="">Select an employee</MenuItem>
              {rows.map((row) => (
                <MenuItem key={row.id} value={row.id}>
                  <Person name={row.name} />
                </MenuItem>
              ))}
            </TextField>
            {employee && (
              <>
                <Person name={employee.name} secondary={employee.email} />
                <Typography sx={{ textTransform: 'capitalize' }}>
                  Status: {employee.status}
                </Typography>
                <Typography>
                  Current roles:{' '}
                  {employee.roles.map((role) => roleLabels[role]).join(', ') || 'No roles'}
                </Typography>
              </>
            )}
            <TextField
              disabled
              label="Access package"
              value=""
              helperText="The approved package-replacement workflow is not connected; individual role commands are not a substitute."
            />
            <Stack direction="row" spacing={1.5}>
              <Button variant="contained" disabled>
                Update access
              </Button>
              <Button variant="contained" color="error" disabled>
                Disable employee
              </Button>
            </Stack>
          </Stack>
        </Section>
        <Section title="Mailing groups">
          <Typography>
            Group membership is not connected. No recipients or delivery status have been inferred
            from employee roles.
          </Typography>
          <Button variant="outlined" disabled sx={{ mt: 2 }}>
            Manage membership
          </Button>
        </Section>
      </Box>
    </Stack>
  );
}
