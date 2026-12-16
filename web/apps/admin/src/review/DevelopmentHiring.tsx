import { Link, useLocation } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { DateTimePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { Heading, Section } from '../workspace/RecordPrimitives';
import { RecordGrid } from '../workspace/RecordGrid';

const columns = [
  { field: 'id', headerName: 'Record ID', flex: 1 },
  { field: 'name', headerName: 'Employee', flex: 1 },
  { field: 'status', headerName: 'Status', flex: 1 },
  { field: 'start', headerName: 'Start date & time', flex: 1 },
  { field: 'zone', headerName: 'Time zone', flex: 1 },
  { field: 'owner', headerName: 'Owner', flex: 1 },
];
const unavailable =
  'Onboarding records are not connected to a Staging read. This is unavailable data, not an empty employee list.';
function HireFields() {
  return (
    <Stack spacing={3}>
      <Section title="Employee information">
        <Stack spacing={2.5}>
          <TextField disabled label="Full name" value="" />
          <TextField
            disabled
            label="Username"
            value=""
            helperText="Unique employee username. This determines their work email."
          />
          <TextField disabled label="Personal email" value="" />
        </Stack>
      </Section>
      <Section title="Work & prepared access">
        <Stack spacing={2.5}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
            <TextField disabled label="Team" value="" />
            <TextField disabled label="Job title" value="" />
          </Box>
          <TextField disabled label="Reports to" value="" />
          <TextField disabled label="Prepared access package" value="" />
          <Typography variant="body2" color="text.secondary">
            The employee sets their own password and MFA during setup. Photo is optional. Mailbox
            and mailing-group membership do not grant application access.
          </Typography>
        </Stack>
      </Section>
      <Section title="Start & ownership">
        <Stack spacing={2.5}>
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DateTimePicker disabled label="Start date & time" value={null} />
          </LocalizationProvider>
          <TextField disabled label="Start time zone" value="" />
          <TextField disabled label="Onboarding owner" value="" />
        </Stack>
      </Section>
    </Stack>
  );
}
export function DevelopmentHiring() {
  const { pathname } = useLocation();
  const creating = pathname.endsWith('/new');
  if (pathname === '/hr/onboarding')
    return (
      <Stack data-table-page spacing={3}>
        <Heading
          title="Onboarding"
          description="Prepare accepted hires for their first day."
          action={
            <Button component={Link} to="/hr/onboarding/new" variant="contained">
              New employee
            </Button>
          }
        />
        <RecordGrid
          label="Onboarding records"
          rows={[]}
          columns={columns}
          unavailable={unavailable}
        />
      </Stack>
    );
  if (pathname.startsWith('/hr/employee-setup/'))
    return (
      <Stack spacing={3} sx={{ maxWidth: 850, mx: 'auto' }}>
        <Button component={Link} to="/hr/onboarding" sx={{ alignSelf: 'flex-start' }}>
          Back to HR
        </Button>
        <Heading title="Employee setup" description="Get ready for your first day." />
        <Stepper activeStep={-1} alternativeLabel>
          {['Confirm information', 'Password', 'MFA & recovery', 'Acknowledgments'].map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
        <Alert severity="info">
          An authorized onboarding record and identity-provider integration are required. No
          credentials are collected or acknowledgments recorded here.
        </Alert>
        <Section title="Confirm information">
          <TextField disabled fullWidth label="Full name" value="" />
          <Button disabled variant="contained" sx={{ mt: 3 }}>
            Continue
          </Button>
        </Section>
      </Stack>
    );
  return (
    <Stack spacing={3} sx={creating ? { maxWidth: 1000 } : undefined}>
      <Button component={Link} to="/hr/onboarding" sx={{ alignSelf: 'flex-start' }}>
        Back
      </Button>
      <Heading
        title={creating ? 'New employee' : 'Onboarding record'}
        description="Prepare onboarding for someone who has accepted their offer."
      />
      <Alert severity="info">
        {unavailable} Creating hires, sending onboarding email and activating access are disabled
        until their contracts are connected.
      </Alert>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: creating ? '1fr' : { xs: '1fr', lg: '1fr 1fr' },
          gap: 3,
        }}
      >
        <HireFields />
        {!creating && (
          <Stack spacing={3}>
            <Section title="Readiness">
              <Typography>
                Required documents, setup completion and start-time readiness are unavailable.
              </Typography>
              <Button disabled variant="contained" sx={{ mt: 2 }}>
                Continue employee setup
              </Button>
            </Section>
            <Section title="Prepared access package">
              <Typography>Not available</Typography>
            </Section>
            <Section title="Follow-up">
              <Typography>Manual follow-up by the record owner.</Typography>
            </Section>
          </Stack>
        )}
      </Box>
      {creating && (
        <>
          <FormControlLabel
            control={<Checkbox disabled checked={false} />}
            label="The offer has been accepted"
          />
          <Stack direction="row" spacing={1.5}>
            <Button disabled variant="contained">
              Create employee
            </Button>
            <Button component={Link} to="/hr/onboarding" variant="outlined">
              Back
            </Button>
          </Stack>
        </>
      )}
    </Stack>
  );
}
