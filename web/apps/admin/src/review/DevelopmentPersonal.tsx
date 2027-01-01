import { Link, useLocation } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CardActionArea,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Heading, Person, Section } from '../workspace/RecordPrimitives';
import { PortalWelcome } from '../workspace/PortalWelcome';

export function DevelopmentPersonal({
  controller,
  sessionMode,
  mode,
  setMode,
}: {
  controller: EmployeeSessionController;
  sessionMode: 'employee' | 'persona';
  mode: 'light' | 'dark';
  setMode(mode: 'light' | 'dark'): void;
}) {
  const { pathname } = useLocation();
  const name = controller.getSnapshot().operator?.display_name ?? 'Employee';
  if (pathname.endsWith('/settings'))
    return (
      <Stack spacing={3}>
        <Heading title="Settings" description="Make the workspace feel like yours." />
        <Section title="Appearance">
          <ToggleButtonGroup
            exclusive
            value={mode}
            aria-label="Appearance"
            onChange={(_, value: 'light' | 'dark' | null) => {
              if (value) setMode(value);
            }}
          >
            <ToggleButton value="light">Light</ToggleButton>
            <ToggleButton value="dark">Dark</ToggleButton>
          </ToggleButtonGroup>
          <Typography sx={{ mt: 2 }} color="text.secondary">
            Applies to this browser session. Motion respects your operating system’s reduced-motion
            preference.
          </Typography>
        </Section>
        <Section title="Work notifications">
          <Typography>Email about assigned work</Typography>
          <Typography sx={{ mt: 1 }} color="text.secondary">
            Notification preferences are not connected. Your saved preference is unavailable.
          </Typography>
        </Section>
      </Stack>
    );
  if (pathname.endsWith('/security'))
    return (
      <Stack spacing={3}>
        <Heading title="Security" description="Your employee sign-in and recovery." />
        <Alert severity="info">
          {sessionMode === 'persona'
            ? 'Staging impersonation. Password, MFA and recovery status are unavailable.'
            : 'Signed in with your employee account. Security settings are not connected yet.'}
        </Alert>
        {['Password', 'Authenticator', 'Recovery codes', 'Active sessions'].map((title, index) => (
          <Section key={title} title={title}>
            <Stack
              direction="row"
              spacing={3}
              sx={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
              <Typography color="text.secondary">
                Not connected yet.
              </Typography>
              <Button variant="outlined" disabled>
                {['Change password', 'Manage MFA', 'Manage recovery', 'Manage sessions'][index]}
              </Button>
            </Stack>
          </Section>
        ))}
      </Stack>
    );
  if (pathname.endsWith('/profile'))
    return (
      <Stack spacing={3}>
        <Heading
          title="My profile"
          description="Your work identity and personal contact information."
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
          <Section title="Personal information">
            <Stack spacing={2.5}>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <Avatar sx={{ width: 64, height: 64 }}>
                  {name
                    .split(' ')
                    .map((part) => part[0])
                    .join('')}
                </Avatar>
                <Button disabled variant="outlined">
                  Change photo
                </Button>
              </Stack>
              <Typography color="text.secondary">
                Personal information and profile saving are not connected. Photo is optional.
              </Typography>
              <TextField
                label="Personal email"
                disabled
                value=""
                helperText="Not available · Never inferred from work email"
              />
              <TextField label="Phone (optional)" disabled value="" helperText="Not available" />
              <Stack direction="row" spacing={1.5}>
                <Button variant="contained" disabled>
                  Save changes
                </Button>
                <Button variant="outlined" disabled>
                  Discard changes
                </Button>
              </Stack>
            </Stack>
          </Section>
          <Section title="Work information">
            <Stack spacing={2}>
              <Person name={name} size={48} />
              <Typography>Work email: Not available in this session read</Typography>
              <Typography>Team and job title: Not available</Typography>
              <Typography variant="body2" color="text.secondary">
                Work identity, team, title and manager are maintained by authorized HR staff.
              </Typography>
            </Stack>
          </Section>
        </Box>
      </Stack>
    );
  return (
    <Stack spacing={3}>
      <PortalWelcome
        name={name}
        label="Your employee home"
        description="Your identity, your setup and your place at Doji."
      />
      <Section title="Your work identity">
        <Person name={name} size={64} />
      </Section>
      <Box
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2,1fr)', xl: 'repeat(4,1fr)' }, gap: 2 }}
      >
        {[
          ['Employee directory', 'Find colleagues and work information', '/employee/directory'],
          ['My profile', 'Your work and personal details', '/employee/profile'],
          ['Security', 'Sign-in, MFA and recovery', '/employee/security'],
          ['Settings', 'Appearance and preferences', '/employee/settings'],
        ].map(([title, detail, to]) => (
          <Paper key={to} variant="outlined">
            <CardActionArea component={Link} to={to!} sx={{ p: 3 }}>
              <Typography variant="h6">{title}</Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                {detail}
              </Typography>
            </CardActionArea>
          </Paper>
        ))}
      </Box>
      <Section title="First-day checklist">
        <Typography>
          Your onboarding checklist is not connected. Completion and mailbox status are unavailable.
        </Typography>
      </Section>
    </Stack>
  );
}
