import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from './navigation';
import {
  Alert,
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
import { useMock } from './state';
import { Heading, Person, Section } from './Patterns';
import { hireReadiness } from './hiring';
const steps = ['Confirm information', 'Password', 'MFA & recovery', 'Acknowledgments'];
export function EmployeeSetup() {
  const { username = '' } = useParams();
  const { employees, hires, setSetup: updateSetup } = useMock();
  const [checked, setChecked] = useState(false);
  const employee = employees.find((e) => e.username === username);
  const hire = hires[username];
  if (!employee || !hire)
    return (
      <Heading title="Setup unavailable" description="Choose an existing onboarding record." />
    );
  const setup = hire.setup;
  const setSetup = (next: typeof setup) => updateSetup(username, next);
  const manager = employees.find((e) => e.username === employee.managerUsername);
  const step = setup.completed;
  return (
    <Stack spacing={3} sx={{ maxWidth: 850, mx: 'auto' }}>
      <Button component={Link} to={'/onboarding/' + username} sx={{ alignSelf: 'flex-start' }}>
        Back to HR record
      </Button>
      <Heading
        title={'Welcome to Doji, ' + employee.name}
        description="Get ready for your first day. This is an employee setup preview—not a real sign-in flow."
      />
      <Stepper activeStep={step} alternativeLabel>
        {steps.map((label) => (
          <Step key={label}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>
      {!hireReadiness(employee, hire) || employee.status === 'Disabled' ? (
        <Alert severity="warning">
          HR must complete hire details and prepare required documents before setup can continue.
          Return to the HR record. Disabled employees cannot continue.
        </Alert>
      ) : step === 4 ? (
        <Section title="You’re ready for your first day">
          <Typography>
            Setup is complete in this scenario. Access still depends on the start time and
            successful provisioning.
          </Typography>
          <Button component={Link} to={'/onboarding/' + username} sx={{ mt: 2 }}>
            Review activation status
          </Button>
        </Section>
      ) : (
        <Section title={steps[step]!}>
          <Stack spacing={3}>
            {step === 0 && (
              <>
                <Person
                  name={employee.name}
                  secondary={'@' + employee.username + ' · ' + employee.title}
                  size={64}
                />
                <Typography>
                  Reports to {manager?.name ?? 'manager not set'}. Photo is optional.
                </Typography>
                <TextField
                  label="Full name"
                  value={employee.name}
                  slotProps={{ input: { readOnly: true } }}
                />
              </>
            )}
            {step === 1 && (
              <>
                <Alert severity="info">Do not enter a real password in this preview.</Alert>
                <TextField label="Password" value="" disabled placeholder="Managed secure setup" />
                <Typography>
                  Password setup will use the employee identity provider, never an HR-visible
                  password field.
                </Typography>
              </>
            )}
            {step === 2 && (
              <>
                <Typography>
                  Set up your authenticator and save your recovery codes securely.
                </Typography>
                <Alert severity="info">
                  No QR code, recovery secret or enrollment is generated here.
                </Alert>
              </>
            )}
            {step === 3 && (
              <>
                <Typography>
                  Review the employee policies and device-security requirements.
                </Typography>
                <Alert severity="warning">
                  Placeholder documents only. This does not record a legal acknowledgment.
                </Alert>
              </>
            )}
            <FormControlLabel
              control={<Checkbox checked={checked} onChange={(_, value) => setChecked(value)} />}
              label="Mark this step complete in the preview"
            />
            <Button
              variant="contained"
              disabled={!checked}
              onClick={() => {
                setSetup({ ...setup, completed: Math.min(4, step + 1) });
                setChecked(false);
              }}
            >
              Continue
            </Button>
          </Stack>
        </Section>
      )}
    </Stack>
  );
}
