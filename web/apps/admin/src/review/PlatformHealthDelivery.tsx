import {
  Chip,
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
import { TableFrame } from '@doji/ui';
import { healthColor, observation } from '../connected/OperationsTables';
import type { HealthCheck } from './platform-health-model';

export function PlatformHealthDelivery({
  checks,
  loading,
}: {
  checks: HealthCheck[];
  loading: boolean;
}) {
  if (loading) return <TableFrame label="Delivery checks" state="loading" footer={null} />;
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        Current delivery checks
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Server publication and notification processing—not confirmation of delivery to a phone.
      </Typography>
      <TableContainer component={Paper} variant="outlined">
        <Table aria-label="Current delivery checks" sx={{ minWidth: 650 }}>
          <TableHead>
            <TableRow>
              <TableCell>Check</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Evidence</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {checks.map((check) => (
              <TableRow key={check.id}>
                <TableCell component="th" scope="row" sx={{ minWidth: 160 }}>
                  {check.name}
                  <Typography variant="caption" sx={{ display: 'block' }} color="text.secondary">
                    {observation(check.observedAt)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={check.label}
                    color={healthColor(check.state)}
                  />
                </TableCell>
                <TableCell>{check.detail}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}
