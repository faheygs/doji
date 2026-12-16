import { Box, Button, Stack, Typography } from '@mui/material';
import { Link } from './navigation';
import { useMock } from './state';
import { Section } from './Patterns';
import { PortalWelcome } from './PortalWelcome';

export function AdminOverview() {
  const { employees, viewer } = useMock();
  const active = employees.filter((e) => e.status === 'Active').length;
  const preparing = employees.filter((e) => e.status === 'Preparing').length;
  return (
    <Stack spacing={3}>
      <PortalWelcome
        name={viewer.name}
        label="Administration overview"
        description="Keep your platform in view and your team's access in order."
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 2 }}>
        <Section title="Active employees">
          <Typography variant="h3">{active}</Typography>
          <Typography color="text.secondary">In this sample directory</Typography>
        </Section>
        <Section title="Preparing access">
          <Typography variant="h3">{preparing}</Typography>
          <Typography color="text.secondary">Not yet active</Typography>
        </Section>
        <Section title="Live health">
          <Typography variant="h6">Not connected</Typography>
          <Typography color="text.secondary">
            No live service observations in this preview
          </Typography>
        </Section>
      </Box>
      <Section title="Access preparation">
        <Typography sx={{ mb: 2 }}>
          Review prepared access for existing hires. Saving a package does not activate an employee
          before onboarding and their start date.
        </Typography>
        <Button component={Link} to="/access">
          Review access & groups
        </Button>
      </Section>
      <Section title="Platform observations">
        <Typography sx={{ mb: 2 }}>
          The health view illustrates healthy, stale, degraded and unavailable evidence. It is not a
          current production status report.
        </Typography>
        <Button component={Link} to="/health">
          View platform health
        </Button>
      </Section>
    </Stack>
  );
}
