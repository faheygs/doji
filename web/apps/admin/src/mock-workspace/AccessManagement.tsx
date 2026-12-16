import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { useMock } from './state';
import { Heading, Person, Section } from './Patterns';
import { accessPackages } from './hiring';
export function Administration() {
  const { employees, updateEmployee, setNotice } = useMock();
  const [selected, setSelected] = useState('jordan.lee');
  const [access, setAccess] = useState('Moderation reviewer');
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState('');
  const [disable, setDisable] = useState(false);
  const [members, setMembers] = useState(['jordan.lee', 'casey.rivera']);
  const employee = employees.find((e) => e.username === selected) ?? employees[1]!;
  return (
    <Stack spacing={3}>
      <Heading
        title="Access & groups"
        description="Access follows responsibility. Mailing groups never grant permissions."
      />
      <Alert severity="info">
        Previewing primary-owner administration. Other admin roles would only receive explicitly
        assigned capabilities.
      </Alert>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
        <Section title="Employee access">
          <Stack spacing={2.5}>
            <TextField
              select
              label="Employee"
              value={employee.username}
              onChange={(e) => {
                setSelected(e.target.value);
                setAccess(employees.find((p) => p.username === e.target.value)!.access);
              }}
            >
              {employees
                .filter((e) => e.name !== 'Gavin Fahey')
                .map((e) => (
                  <MenuItem key={e.username} value={e.username}>
                    <Person name={e.name} />
                  </MenuItem>
                ))}
            </TextField>
            <Person name={employee.name} secondary={employee.status + ' · ' + employee.access} />
            {employee.status === 'Preparing' && (
              <Alert severity="info">
                Prepared access only. This employee stays inactive until onboarding and start-time
                requirements are met.
              </Alert>
            )}
            <TextField
              select
              label="Access package"
              value={access}
              onChange={(e) => setAccess(e.target.value)}
            >
              {accessPackages.map((role) => (
                <MenuItem key={role} value={role}>
                  {role}
                </MenuItem>
              ))}
            </TextField>
            <Typography variant="body2" color="text.secondary">
              Replacing a package removes permissions that are no longer needed. No extra approval
              queue is proposed.
            </Typography>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                onClick={() => {
                  setDisable(false);
                  setReason('');
                  setConfirm(true);
                }}
              >
                {employee.status === 'Preparing' ? 'Save prepared access' : 'Update access'}
              </Button>
              <Button
                variant="contained"
                color="error"
                disabled={employee.status === 'Disabled'}
                onClick={() => {
                  setDisable(true);
                  setReason('');
                  setConfirm(true);
                }}
              >
                Disable employee
              </Button>
            </Stack>
          </Stack>
        </Section>
        <Section title="Mailing groups">
          <Typography sx={{ fontWeight: 650 }}>Moderation team</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ my: 2 }}>
            Distribution-list membership is a separate concern. This sample does not create a
            mailbox or send mail.
          </Typography>
          <Stack>
            {employees
              .filter((e) => e.status === 'Active')
              .map((e) => (
                <FormControlLabel
                  key={e.username}
                  control={
                    <Switch
                      checked={members.includes(e.username)}
                      onChange={(_, checked) =>
                        setMembers((m) =>
                          checked ? [...m, e.username] : m.filter((u) => u !== e.username),
                        )
                      }
                    />
                  }
                  label={<Person name={e.name} />}
                />
              ))}
          </Stack>
          <Divider sx={{ my: 2 }} />
          <Typography variant="body2">
            {
              members.filter((username) =>
                employees.some((e) => e.username === username && e.status === 'Active'),
              ).length
            }{' '}
            active sample recipients · No application permissions
          </Typography>
        </Section>
      </Box>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="access-title"
      >
        <DialogTitle id="access-title">
          {disable ? 'Disable employee access?' : 'Replace access package?'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Person name={employee.name} />
            <Typography>
              {disable
                ? 'The sample employee will no longer appear in the active directory.'
                : `Replace ${employee.access} with ${access}. Old package permissions do not remain.`}
            </Typography>
            <TextField
              autoFocus
              required
              label="Reason"
              multiline
              minRows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <Alert severity="info">Mock data only. No real permissions or sessions change.</Alert>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setConfirm(false)}>Cancel</Button>
          <Button
            variant="contained"
            color={disable ? 'error' : 'primary'}
            disabled={!reason.trim()}
            onClick={() => {
              updateEmployee({
                ...employee,
                access: disable ? employee.access : access,
                status: disable ? 'Disabled' : employee.status,
              });
              setConfirm(false);
              setNotice('Sample employee updated. Live access is unchanged.');
            }}
          >
            {disable ? 'Disable employee' : 'Confirm access change'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
