import { Box, Button, Link as MuiLink, Stack, Typography } from '@mui/material';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import { Link } from './navigation';
import { useMock } from './state';
import { attentionRecords, recordQueuePath } from './work-view';
import { OverviewCard } from './OverviewPresentation';

export function UnassignedAttention() {
  const { visibleRecords } = useMock();
  const records = attentionRecords(visibleRecords);
  const first = records[0];
  return (
    <OverviewCard
      title="Unassigned and time-sensitive"
      icon={<AccessTimeRounded />}
      accent="warning"
      compact
    >
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={2}
        sx={{ mt: 1.5, alignItems: { lg: 'center' }, justifyContent: 'space-between' }}
      >
        <Box>
          <Typography sx={{ fontWeight: 650 }}>
            {records.length
              ? `${records.length} ${records.length === 1 ? 'review needs' : 'reviews need'} an owner.`
              : 'No unassigned reviews due soon.'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Overdue or due within 2 hours.
          </Typography>
        </Box>
        {first && (
          <Stack spacing={0.5}>
            <Typography variant="body2" color="text.secondary">
              Earliest target
            </Typography>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <MuiLink component={Link} to={recordQueuePath(first) + '/' + first.id}>
                {first.id}
              </MuiLink>
              <Typography variant="body2" color={first.hours < 0 ? 'error.main' : 'text.primary'}>
                {first.due}
              </Typography>
            </Stack>
          </Stack>
        )}
      </Stack>
      <Box sx={{ mt: 'auto', pt: 2 }}>
        <Button component={Link} to={first ? recordQueuePath(first) + '/' + first.id : '/reports'}>
          {first ? 'Open next review' : 'View reports'}
        </Button>
      </Box>
    </OverviewCard>
  );
}
