import { useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Link } from './navigation';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Checkbox,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMock } from './state';
import { onboardingGate } from './model';
import { hireReadiness } from './hiring';
import { Heading, Section } from './Patterns';
import { HireDetails } from './HireDetails';
import { Assignment } from './Assignment';

export function Onboarding() {
  const { search } = useLocation();
  const { username = '' } = useParams();
  const { employees, records, hires, setSetup: updateSetup } = useMock();
  const [email, setEmail] = useState(false);
  const employee = employees.find((e) => e.username === username);
  const hire = hires[username];
  const record = records.find((r) => r.id === hire?.recordId);
  if (!employee || !hire || !record)
    return (
      <Heading
        title="Onboarding unavailable"
        description="Choose an existing accepted-hire record."
      />
    );
  const { setup } = hire;
  const setSetup = (next: typeof setup) => updateSetup(username, next);
  const ready = hireReadiness(employee, hire) && employee.status !== 'Disabled';
  const gate =
    employee.status === 'Disabled'
      ? 'Disabled'
      : onboardingGate(ready && setup.completed === 4, setup.started, setup.failed);
  const setupUrl = '/employee-setup/' + username;
  return (
    <Stack spacing={3}>
      <Button component={Link} to={'/onboarding' + search} sx={{ alignSelf: 'flex-start' }}>
        All onboarding records
      </Button>
      <Heading
        title={employee.name}
        description={'Accepted hire · ' + record.id}
        action={
          <Chip
            variant="outlined"
            label={gate}
            color={gate === 'Active employee' ? 'success' : 'default'}
          />
        }
      />
      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Box sx={{ width: 260 }}>
          <Assignment record={record} />
        </Box>
        <Button onClick={() => setEmail(true)}>Preview onboarding email</Button>
        <Button component={Link} to={setupUrl}>
          Preview employee setup
        </Button>
      </Stack>
      <Alert severity={setup.started && gate !== 'Active employee' ? 'warning' : 'info'}>
        {gate}. Required setup, start time and successful provisioning must all qualify. This is a
        simulated state, not actual access.
      </Alert>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
        <HireDetails key={username} employee={employee} hire={hire} />
        <Stack spacing={3}>
          <Section title="Readiness">
            <Stack spacing={2}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={setup.prepared}
                    onChange={(_, checked) =>
                      setSetup({
                        ...setup,
                        prepared: checked,
                        completed: checked ? setup.completed : 0,
                      })
                    }
                  />
                }
                label="Simulate required documents prepared"
              />
              <Typography variant="body2" color="text.secondary">
                Real employment policies have not been authored. Completion here is sample data
                only.
              </Typography>
              {!ready && (
                <Alert severity="warning">
                  Before setup, complete the personal email, team, job title, manager, start time
                  and required documents. Disabled employees cannot continue.
                </Alert>
              )}
              <Typography>Employee setup: {setup.completed} of 4 steps complete</Typography>
              <Button component={Link} to={setupUrl} variant="contained" disabled={!ready}>
                Continue mock setup
              </Button>
              <TextField
                select
                label="Activation scenario"
                value={!setup.started ? 'future' : setup.failed ? 'failed' : 'reached'}
                onChange={(e) =>
                  setSetup({
                    ...setup,
                    started: e.target.value !== 'future',
                    failed: e.target.value === 'failed',
                  })
                }
              >
                <MenuItem value="future">Before start date</MenuItem>
                <MenuItem value="reached">Start date reached</MenuItem>
                <MenuItem value="failed">Provisioning failed</MenuItem>
              </TextField>
            </Stack>
          </Section>
          <Section title="Prepared access package">
            <Typography sx={{ fontWeight: 650 }}>{employee.access}</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              This package is attached to the same employee record used by Access &amp; groups.
              Saving it does not activate permissions. Roles are independent of mailbox and
              distribution lists.
            </Typography>
          </Section>
          <Section title="Follow-up">
            <Typography>
              Manual follow-up by the record owner. No automatic reminders are sent.
            </Typography>
          </Section>
        </Stack>
      </Box>
      <Dialog
        open={email}
        onClose={() => setEmail(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="email-preview-title"
      >
        <DialogTitle id="email-preview-title">Onboarding email preview</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography color="text.secondary">
              To: {hire.personalEmail || 'Personal email not set'} · Not sent
            </Typography>
            <Typography variant="h5">Welcome to Doji, {employee.name}</Typography>
            <Typography>
              Your first day: {hire.startLocal.replace('T', ' · ') || 'Not set'} · {hire.timeZone}.
              Complete account setup, MFA and required acknowledgments. Work access starts only
              after setup and your start time.
            </Typography>
            {!ready && (
              <Alert severity="warning">
                Preparation is incomplete. This is a text preview only.
              </Alert>
            )}
            <Button
              component={Link}
              to={setupUrl}
              variant="contained"
              onClick={() => setEmail(false)}
            >
              Preview setup link
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setEmail(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
