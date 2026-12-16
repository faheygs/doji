import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import { Link } from './navigation';
import { useMock } from './state';
import { UnassignedAttention } from './UnassignedAttention';
import { OverviewCard, ModerationWelcome } from './OverviewPresentation';

const countLabel = (count: number, singular: string) =>
  `${count} ${singular}${count === 1 ? '' : 's'}`;

export function ModerationOverview() {
  const { visibleRecords, viewer } = useMock();
  const open = visibleRecords.filter((record) => record.status !== 'Resolved');
  const mine = open.filter((record) => record.owner === viewer.name);
  const nextTarget = [...mine].sort((a, b) => a.hours - b.hours)[0];
  const unassigned = open.filter((record) => !record.owner).length;
  const removals = open.filter((record) => record.type === 'Removal request');
  return (
    <Stack spacing={2}>
      <ModerationWelcome name={viewer.name} />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
          gap: 2,
        }}
      >
        <OverviewCard title="My work" icon={<AssignmentOutlined />} accent="secondary">
          <Typography variant="h4" component="p" sx={{ mt: 2 }}>
            {countLabel(mine.length, 'open review')}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            {mine.length ? 'Assigned to you.' : 'No open reviews assigned to you.'}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              mt: 1.5,
              color: nextTarget && nextTarget.hours < 0 ? 'error.main' : 'text.secondary',
            }}
          >
            {nextTarget
              ? `Next target: ${nextTarget.due.toLowerCase()}.`
              : `${countLabel(unassigned, 'review')} still waiting for an owner.`}
          </Typography>
          <Box sx={{ mt: 'auto', pt: 2 }}>
            <Button variant="contained" component={Link} to="/my-work">
              Open my work
            </Button>
          </Box>
        </OverviewCard>
        {[
          {
            area: 'Reports',
            type: 'Report',
            title: 'Reports',
            icon: <ShieldOutlined />,
            accent: 'primary' as const,
            path: '/reports',
            action: 'View reports',
          },
          {
            area: 'Submitted Dojis',
            type: 'Submitted Doji',
            title: 'Submitted Dojis',
            icon: <LightbulbOutlined />,
            accent: 'secondary' as const,
            path: '/submitted-dojis',
            action: 'View submitted Dojis',
          },
        ].map((brief) => {
          const records = open.filter((record) => record.type === brief.type);
          const waiting = records.filter((record) => !record.owner).length;
          const urgent = records.filter((record) => record.priority === 'Urgent').length;
          const overdue = records.filter((record) => record.hours < 0).length;
          return (
            <OverviewCard
              key={brief.area}
              title={brief.title}
              icon={brief.icon}
              accent={brief.accent}
            >
              <Typography variant="h4" component="p" sx={{ mt: 2 }}>
                {countLabel(records.length, 'open review')}
              </Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                {waiting
                  ? `${countLabel(waiting, 'review')} waiting for an owner.`
                  : records.length
                    ? 'Every open review has an owner.'
                    : 'No open reviews in this area.'}
              </Typography>
              <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.5 }}>
                {urgent > 0 && (
                  <Chip
                    size="small"
                    variant="outlined"
                    color="warning"
                    label={`${urgent} urgent`}
                  />
                )}
                {overdue > 0 && (
                  <Chip
                    size="small"
                    variant="outlined"
                    color="error"
                    label={`${overdue} past internal target`}
                  />
                )}
                {!urgent && !overdue && (
                  <Typography variant="body2" color="text.secondary">
                    {records.length ? 'Ready for a thoughtful review.' : 'You’re caught up here.'}
                  </Typography>
                )}
              </Stack>
              <Box sx={{ mt: 'auto', pt: 2 }}>
                <Button component={Link} to={brief.path}>
                  {brief.action}
                </Button>
              </Box>
            </OverviewCard>
          );
        })}
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 2fr) minmax(0, 1fr)' },
          gap: 2,
        }}
      >
        <UnassignedAttention />
        <OverviewCard title="Removal requests" icon={<ShieldOutlined />} accent="primary" compact>
          <Typography sx={{ mt: 1.5 }}>
            {countLabel(removals.length, 'open removal request')}.
          </Typography>
          <Box sx={{ mt: 'auto', pt: 2 }}>
            <Button component={Link} to="/removal-requests">
              View removal requests
            </Button>
          </Box>
        </OverviewCard>
      </Box>
    </Stack>
  );
}
