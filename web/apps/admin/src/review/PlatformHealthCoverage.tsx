import {
  Alert,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import { TableFrame } from '@doji/ui';
import { observation } from '../connected/OperationsTables';
import type { HealthCheck } from './platform-health-model';

const gaps = [
  ['Accounts & profiles', 'Device observations cover sign-in, signup, session restoration/renewal and profile saves when enabled. Failures that never reach an authenticated session are not collected. These are not whole-app success rates.'],
  [
    'Participation & rewards',
    'Failed attempts, exact speed-band eligibility, bonuses and XP. Completion Sparks checks are bounded to the latest Doji.',
  ],
  ['Feed & media', 'Upload completion, image display and feed loading on members’ devices.'],
  [
    'Infrastructure & delivery',
    'Database capacity, hosting uptime, email receipt and notification display.',
  ],
] as const;
export function PlatformHealthCoverage({
  checks,
  data,
  loading,
  failed,
}: {
  checks: HealthCheck[];
  data: EmployeeHealth | undefined;
  loading: boolean;
  failed: boolean;
}) {
  if (loading) return <TableFrame label="Monitoring coverage" state="loading" footer={null} />;
  const devices = data?.mobile_workflows;
  const deviceTime = Date.parse(devices?.checked_at ?? '');
  const currentDevices =
    Number.isFinite(deviceTime) &&
    deviceTime <= Date.now() + 60000 &&
    Date.now() - deviceTime <= 180000;
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        What this dashboard can verify
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Observation times belong to the source. Refreshing does not make an old reading current.
      </Typography>
      {failed && (
        <Alert severity="warning">
          Source readings are unavailable. Coverage cannot be confirmed.
        </Alert>
      )}
      <TableContainer component={Paper} variant="outlined">
        <Table aria-label="Monitoring coverage" sx={{ minWidth: 650 }}>
          <TableHead>
            <TableRow>
              <TableCell>Check</TableCell>
              <TableCell>Latest result</TableCell>
              <TableCell>Observed</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {checks.map((check) => (
              <TableRow key={check.id}>
                <TableCell component="th" scope="row">
                  {check.name}
                </TableCell>
                <TableCell>{check.label}</TableCell>
                <TableCell>
                  {check.observedAt ? observation(check.observedAt) : 'Per-record times in details'}
                </TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell component="th" scope="row">
                Device reports
              </TableCell>
              <TableCell>
                {devices?.status === 'disabled'
                  ? 'Not enabled'
                  : devices?.status === 'ready'
                    ? currentDevices
                      ? 'Partial, device-reported evidence'
                      : 'Outdated'
                    : 'Unavailable'}
              </TableCell>
              <TableCell>{observation(devices?.checked_at)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Typography component="h2" variant="h6">
          Not fully measured
        </Typography>
        <List disablePadding>
          {gaps.map(([name, detail]) => (
            <ListItem key={name} disableGutters>
              <ListItemText primary={name} secondary={detail} />
            </ListItem>
          ))}
        </List>
      </Paper>
    </Stack>
  );
}
