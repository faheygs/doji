import {
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Divider,
  List,
  ListItem,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import { healthColor, observation } from '../connected/OperationsTables';
import { needsAttention, type HealthCheck, type HealthSection } from './platform-health-model';

export function PlatformHealthOverview({
  checks,
  loading,
  failed,
  paused,
  onOpen,
  children,
}: {
  checks: HealthCheck[];
  loading: boolean;
  failed: boolean;
  paused: boolean;
  onOpen(section: HealthSection): void;
  children?: ReactNode;
}) {
  if (loading)
    return (
      <Stack spacing={2} aria-label="Loading platform health" role="status">
        <Skeleton variant="rounded" height={130} />
        <Skeleton variant="rounded" height={190} />
        <Skeleton variant="rounded" height={250} />
      </Stack>
    );
  const attention = checks.filter(needsAttention);
  const unknown = checks.filter((check) => check.state === 'unknown');
  const healthy = checks.filter((check) => check.state === 'healthy');
  const title =
    failed || paused
      ? 'Current health is unverified'
      : attention.length
        ? 'There’s something to review'
        : unknown.length
          ? 'Some checks need more data'
          : 'Available checks are within target';
  return (
    <Stack spacing={3}>
      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, md: 3 },
          borderTop: 3,
          borderTopColor: attention.length ? 'warning.main' : 'secondary.main',
        }}
      >
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          sx={{ gap: 3, justifyContent: 'space-between', alignItems: { lg: 'center' } }}
        >
          <Box sx={{ maxWidth: 640 }}>
            <Typography variant="overline" color="text.secondary">
              Status at a glance
            </Typography>
            <Typography component="h2" variant="h5">
              {title}
            </Typography>
            <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>
              Measured checks only—not a whole-app uptime guarantee.
            </Typography>
          </Box>
          <Stack
            direction="row"
            divider={<Divider orientation="vertical" flexItem />}
            sx={{ gap: { xs: 2, md: 4 } }}
          >
            {[
              [attention.length, 'To review'],
              [healthy.length, 'Checks clear'],
              [unknown.length, 'Limited readings'],
            ].map(([count, label]) => (
              <Box key={label}>
                <Typography variant="h4" component="p">
                  {failed || paused ? '—' : count}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {label}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Stack>
      </Paper>
      <Paper
        variant="outlined"
        component="section"
        aria-labelledby="health-attention-title"
        sx={{ p: { xs: 2, md: 3 } }}
      >
        <Typography id="health-attention-title" component="h2" variant="h6">
          Needs attention
        </Typography>
        {attention.length ? (
          <List disablePadding>
            {attention.map((check, index) => (
              <ListItem
                key={check.id}
                disableGutters
                divider={index < attention.length - 1}
                sx={{ gap: 2, py: 2, flexWrap: 'wrap' }}
              >
                <Box sx={{ flex: '1 1 260px' }}>
                  <Typography sx={{ fontWeight: 650 }}>{check.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {check.label}
                  </Typography>
                </Box>
                <Button variant="outlined" size="small" onClick={() => onOpen(check.section)}>
                  {check.action}
                </Button>
              </ListItem>
            ))}
          </List>
        ) : (
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            {failed || paused
              ? 'Restore the monitoring connection to assess current issues.'
              : 'No problems flagged by the available readings.'}
          </Typography>
        )}
      </Paper>
      {children}
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
        <Typography component="h2" variant="h6">
          Service checks
        </Typography>
        <Button size="small" onClick={() => onOpen(6)}>
          View monitoring coverage
        </Button>
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            md: 'repeat(2, minmax(0, 1fr))',
            xl: 'repeat(3, minmax(0, 1fr))',
          },
          gap: 2,
        }}
      >
        {checks.map((check) => (
          <Card
            key={check.id}
            variant="outlined"
            sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}
          >
            <CardContent sx={{ flex: 1 }}>
              <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 650 }}>
                {check.name}
              </Typography>
              <Chip
                size="small"
                color={healthColor(check.state)}
                variant="outlined"
                label={check.label}
                sx={{
                  my: 1.5,
                  maxWidth: '100%',
                  height: 'auto',
                  '& .MuiChip-label': { whiteSpace: 'normal', py: 0.5 },
                }}
              />
              <Typography variant="body2" color="text.secondary">
                {check.detail}
              </Typography>
            </CardContent>
            <CardActions
              sx={{
                px: 2,
                pb: 2,
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 1,
                flexWrap: 'wrap',
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {check.observedAt
                  ? `Observed ${observation(check.observedAt)}`
                  : 'See source details'}
              </Typography>
              <Button
                size="small"
                onClick={() => onOpen(check.section)}
                aria-label={`Details for ${check.name}`}
              >
                Details
              </Button>
            </CardActions>
          </Card>
        ))}
      </Box>
    </Stack>
  );
}
