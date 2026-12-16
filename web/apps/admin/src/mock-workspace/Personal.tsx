import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from './navigation';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CardActionArea,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useMock } from './state';
import { Heading, Person, Section } from './Patterns';
import { PortalWelcome } from './PortalWelcome';

export function Personal() {
  const { pathname } = useLocation();
  const state = useMock();
  const { viewer, employees, personal, setPersonal, mode, setMode, setNotice } = state;
  const [draft, setDraft] = useState(personal);
  const [failure, setFailure] = useState(false);
  const [error, setError] = useState(false);
  const [emailUpdates, setEmailUpdates] = useState(true);
  const employee = employees.find((e) => e.name === viewer.name)!;
  if (pathname === '/employee/settings')
    return (
      <Stack spacing={3}>
        <Heading title="Settings" description="Make the workspace feel like yours." />
        <Section title="Appearance">
          <ToggleButtonGroup
            exclusive
            value={mode}
            onChange={(_, value: 'light' | 'dark' | null) => {
              if (value) setMode(value);
            }}
            aria-label="Appearance"
          >
            <ToggleButton value="light">Light</ToggleButton>
            <ToggleButton value="dark">Dark</ToggleButton>
          </ToggleButtonGroup>
          <Typography color="text.secondary" sx={{ mt: 2 }}>
            Motion respects your operating system’s reduced-motion preference.
          </Typography>
        </Section>
        <Section title="Work notifications">
          <FormControlLabel
            control={
              <Switch checked={emailUpdates} onChange={(_, checked) => setEmailUpdates(checked)} />
            }
            label="Email about assigned work"
          />
          <Typography color="text.secondary" variant="body2">
            Sample preference only. No emails are sent; mandatory security notices would be managed
            separately.
          </Typography>
        </Section>
      </Stack>
    );
  if (pathname === '/employee/security')
    return (
      <Stack spacing={3}>
        <Heading title="Security" description="Manage your employee sign-in and recovery." />
        <Alert severity="info">
          Security actions are illustrative only. This preview does not collect credentials or
          contact an identity provider.
        </Alert>
        {['Password', 'Authenticator', 'Recovery codes', 'Active sessions'].map((title, index) => (
          <Section key={title} title={title}>
            <Stack
              direction="row"
              spacing={3}
              sx={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
              <Typography color="text.secondary">
                {
                  [
                    'Set during employee onboarding.',
                    'Configured · Sample status',
                    'Stored securely by the employee · Sample status',
                    'This browser · Sample session',
                  ][index]
                }
              </Typography>
              <Button disabled>
                {['Change password', 'Manage MFA', 'Manage recovery', 'Manage sessions'][index]}
              </Button>
            </Stack>
          </Section>
        ))}
      </Stack>
    );
  if (pathname === '/employee/profile')
    return (
      <Stack spacing={3}>
        <Heading
          title="My profile"
          description="Your work identity and personal contact information."
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
          <Section title="Personal information">
            <Stack
              component="form"
              spacing={2.5}
              onSubmit={(event) => {
                event.preventDefault();
                if (failure) {
                  setError(true);
                  return;
                }
                setPersonal(draft);
                setError(false);
                setNotice('Profile saved in this preview only.');
              }}
            >
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <Avatar
                  sx={{
                    width: 64,
                    height: 64,
                    bgcolor: draft.photo ? 'secondary.main' : 'action.selected',
                  }}
                >
                  {draft.photo
                    ? '★'
                    : viewer.name
                        .split(' ')
                        .map((s) => s[0])
                        .join('')}
                </Avatar>
                <Button onClick={() => setDraft({ ...draft, photo: !draft.photo })}>
                  {draft.photo ? 'Remove sample avatar' : 'Try sample avatar'}
                </Button>
              </Stack>
              <Typography variant="body2" color="text.secondary">
                Photo is optional. This preview uses a sample avatar, not an upload.
              </Typography>
              <TextField
                required
                type="email"
                label="Personal email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                helperText="Restricted personal information; not in the employee directory."
              />
              <TextField
                type="tel"
                label="Phone (optional)"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              />
              {error && (
                <Alert severity="error">
                  Simulated save failure. Your changes are still here. Turn off the failure scenario
                  and save again.
                </Alert>
              )}
              <FormControlLabel
                control={<Switch checked={failure} onChange={(_, value) => setFailure(value)} />}
                label="Preview a save failure"
              />
              <Stack direction="row" spacing={1.5}>
                <Button type="submit" variant="contained">
                  Save changes
                </Button>
                <Button
                  onClick={() => {
                    setDraft(personal);
                    setError(false);
                  }}
                >
                  Discard changes
                </Button>
              </Stack>
            </Stack>
          </Section>
          <Section title="Work information">
            <Stack spacing={2}>
              <Person name={employee.name} secondary={'@' + employee.username} size={48} />
              <Typography>{employee.username}@dojipro.com</Typography>
              <Typography>
                {employee.title} · {employee.team}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Work identity, team, title and manager are maintained by authorized HR staff.
                Personal email changes would require verification in the connected experience.
              </Typography>
            </Stack>
          </Section>
        </Box>
      </Stack>
    );
  return (
    <Stack spacing={3}>
      <PortalWelcome
        name={viewer.name}
        label="Your employee home"
        description="Your identity, your setup and your place at Doji."
      />
      <Section title="Your work identity">
        <Person name={viewer.name} secondary={employee.title + ' · ' + employee.team} size={64} />
      </Section>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 2 }}>
        {[
          ['My profile', 'Your work and personal details', '/me/profile'],
          ['Security', 'Sign-in, MFA and recovery', '/me/security'],
          ['Settings', 'Appearance and preferences', '/me/settings'],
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
          Confirm your work mailbox and meet your manager. Mailbox confirmation does not control
          application permissions.
        </Typography>
      </Section>
    </Stack>
  );
}
