import { Link } from './navigation';
import { workspaces } from './workspaces';
import {
  Box,
  Button,
  CardActionArea,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { prioritize } from './model';
import { useMock } from './state';
import { PortalWelcome } from './PortalWelcome';

export function Overview() {
  const { visibleRecords, viewer, workspace } = useMock();
  const active = visibleRecords.filter((r) => r.status !== 'Resolved');
  const cards = [
    {
      title: 'Assigned to you',
      detail: 'Your open work',
      count: active.filter((r) => r.owner === viewer.name).length,
      color: 'secondary.main',
    },
    {
      title: 'Unassigned',
      detail: 'Ready for someone to take ownership',
      count: active.filter((r) => !r.owner).length,
      color: 'primary.main',
    },
    {
      title: 'Overdue',
      detail: 'Past the internal target',
      count: active.filter((r) => r.hours < 0).length,
      color: 'error.main',
    },
  ];
  return (
    <Stack spacing={3}>
      <PortalWelcome
        name={viewer.name}
        label={workspaces[workspace].name + ' overview'}
        description="Start with what matters. Your highest-priority work comes first."
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 2 }}>
        {cards.map((card) => (
          <Paper key={card.title} variant="outlined" sx={{ overflow: 'hidden' }}>
            <CardActionArea component={Link} to="/work" sx={{ p: 3, height: '100%' }}>
              <Typography sx={{ fontWeight: 650 }}>{card.title}</Typography>
              <Typography variant="h3" sx={{ color: card.color, my: 1 }}>
                {card.count}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {card.detail}
              </Typography>
            </CardActionArea>
          </Paper>
        ))}
      </Box>
      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        <Stack direction="row" sx={{ p: 3, alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography component="h2" variant="h6">
              Priorities
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Urgency first, then earliest target.
            </Typography>
          </Box>
          <Chip label={`${active.length} active`} variant="outlined" size="small" />
        </Stack>
        <Divider />
        {prioritize(active)
          .slice(0, 5)
          .map((record) => (
            <CardActionArea
              key={record.id}
              component={Link}
              to={'/work/' + record.id}
              aria-label={'Open ' + record.title}
              sx={{ px: 3, py: 2.5, borderBottom: '1px solid', borderColor: 'divider' }}
            >
              <Stack direction="row" spacing={3} sx={{ alignItems: 'center' }}>
                <Box sx={{ flex: 1 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      {record.area}
                    </Typography>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={record.priority}
                      color={
                        record.priority === 'Urgent'
                          ? 'error'
                          : record.priority === 'High'
                            ? 'warning'
                            : 'default'
                      }
                    />
                  </Stack>
                  <Typography sx={{ fontWeight: 650 }}>{record.title}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {record.status}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: 'right', minWidth: 180 }}>
                  <Typography
                    variant="body2"
                    color={record.hours < 0 ? 'error.main' : 'text.primary'}
                    sx={{ fontWeight: 650 }}
                  >
                    {record.due}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Internal target
                  </Typography>
                </Box>
              </Stack>
            </CardActionArea>
          ))}
        {!active.length && (
          <Typography sx={{ p: 4 }}>
            You’re all caught up here. Completed records are still in the full list.
          </Typography>
        )}
        <Stack direction="row" sx={{ p: 2, justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            Within {workspaces[workspace].name}.
          </Typography>
          <Button component={Link} to="/work">
            View all records
          </Button>
        </Stack>
      </Paper>
    </Stack>
  );
}
