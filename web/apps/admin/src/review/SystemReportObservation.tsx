import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { Person } from '../workspace/RecordPrimitives';
import { CommentContentObservation } from './CommentContentObservation';

const time = (value: string) =>
  new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
export function SystemReportObservation({ item }: { item: ModerationRecord }) {
  const observation = item.report.systemObservation;
  if (!observation) return null;
  if (observation.content) return <CommentContentObservation item={item} />;
  return (
    <Card variant="outlined" component="section" aria-labelledby="system-observation-title">
      <CardHeader
        title="System flagged"
        subheader="Repeated comment activity on one post"
        slotProps={{ title: { id: 'system-observation-title', component: 'h2', variant: 'h6' } }}
      />
      <CardContent>
        <Stack spacing={2}>
          <Box>
            <Typography variant="body2" color="text.secondary">
              Flagged account
            </Typography>
            <Person name={item.report.subject?.label || 'Account unavailable'} size={32} />
          </Box>
          <Alert severity="info">
            Rate-rule evidence, not a violation finding. A cooldown is not a moderation decision.
          </Alert>
          <Typography variant="subtitle2">
            {observation.totalEpisodes} recorded cooldown episodes
          </Typography>
          {observation.episodes.map((episode, index) => (
            <Accordion key={episode.id} defaultExpanded={index === 0} disableGutters>
              <AccordionSummary
                expandIcon={<ExpandMore />}
                aria-controls={`episode-${episode.id}`}
                id={`episode-heading-${episode.id}`}
              >
                <Stack>
                  <Typography variant="subtitle2">
                    {episode.reason === 'duplicate' ? 'Repeated comment' : 'Rapid comments'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {time(episode.startedAt)}
                  </Typography>
                </Stack>
              </AccordionSummary>
              <AccordionDetails id={`episode-${episode.id}`}>
                <Stack spacing={1.5}>
                  <Typography variant="body2">
                    Post-specific pause until {time(episode.pauseUntil)}
                  </Typography>
                  <Typography variant="subtitle2">Blocked attempt — not posted</Typography>
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {episode.attemptedBody}
                  </Typography>
                  <Divider />
                  <Typography variant="subtitle2">Recent accepted comments at the time</Typography>
                  {episode.comments.map((comment) => (
                    <Box key={comment.id}>
                      <Typography variant="caption" color="text.secondary">
                        {time(comment.createdAt)}
                      </Typography>
                      <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {comment.body ?? 'Comment text was unavailable when captured.'}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </AccordionDetails>
            </Accordion>
          ))}
          {observation.totalEpisodes > observation.episodes.length && (
            <Typography variant="body2" color="text.secondary">
              Showing the latest {observation.episodes.length} episodes.
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
