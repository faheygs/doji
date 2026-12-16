import {
  Alert,
  Box,
  Card,
  CardContent,
  CardHeader,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { Person } from '../workspace/RecordPrimitives';

const time = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
export function CommentContentObservation({ item }: { item: ModerationRecord }) {
  const content = item.report.systemObservation?.content;
  if (!content) return null;
  return (
    <Card variant="outlined" component="section" aria-labelledby="content-observation-title">
      <CardHeader
        title="System flagged"
        subheader={content.label}
        slotProps={{ title: { id: 'content-observation-title', component: 'h2', variant: 'h6' } }}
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
            A rule match needs human review. It is not a violation finding.
          </Alert>
          <Box>
            <Typography variant="subtitle2">
              {content.commentId ? 'Comment as submitted' : 'Blocked attempt — not posted'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {time(content.createdAt)}
            </Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {content.body}
            </Typography>
          </Box>
          <Divider />
          <Box>
            <Typography variant="subtitle2">Why this was flagged</Typography>
            {content.matches.map((match, index) => (
              <Typography key={`${index}-${match}`} sx={{ overflowWrap: 'anywhere' }}>
                {match}
              </Typography>
            ))}
            <Typography variant="caption" color="text.secondary">
              English pattern rules · Version {content.version}. Review the surrounding context
              before deciding.
            </Typography>
          </Box>
          {content.context.length > 0 && (
            <Box>
              <Typography variant="subtitle2">Earlier comments in the same thread</Typography>
              {content.context.map((comment) => (
                <Box key={comment.id} sx={{ mt: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    {time(comment.createdAt)}
                  </Typography>
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {comment.body}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
