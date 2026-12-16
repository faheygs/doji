import { Alert, Box, Card, CardContent, CardHeader, Paper, Stack, Typography } from '@mui/material';
import PhotoCameraOutlined from '@mui/icons-material/PhotoCameraOutlined';
import type { IdeaRecord } from '@doji/portal-data/idea-record';
import { Person } from '../workspace/RecordPrimitives';

export const ideaFormats: Record<string, string> = {
  question: 'Question',
  photo_idea: 'Photo challenge',
  poll: 'Poll',
  wyr: 'Would you rather',
  format_question: 'Formatted response',
};

/** Preview submitted instructions, not a fictional member answer or published challenge. */
export function DevelopmentIdeaPreview({ idea }: { idea: IdeaRecord['idea'] }) {
  const choices = ['poll', 'wyr'].includes(idea.kind);
  return (
    <Card variant="outlined">
      <CardHeader
        title={
          <Person
            name={idea.author || 'Member unavailable'}
            secondary={idea.username ? `@${idea.username}` : 'Submitted by'}
            size={44}
          />
        }
        subheader={idea.createdAt ? new Date(idea.createdAt).toLocaleString() : undefined}
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      />
      <CardContent sx={{ p: { xs: 3, lg: 4 } }}>
        <Stack spacing={3}>
          <Typography variant="overline" color="primary">
            {ideaFormats[idea.kind] ?? idea.kind}
          </Typography>
          <Typography
            component="h2"
            variant="h4"
            sx={{ maxWidth: '36ch', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {idea.body}
          </Typography>
          {choices && (
            <Box
              component="ol"
              aria-label="Submitted response options"
              sx={{
                p: 0,
                m: 0,
                listStyle: 'none',
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: idea.kind === 'wyr' ? '1fr 1fr' : '1fr' },
                gap: 1.5,
                maxWidth: 780,
              }}
            >
              {idea.options.map((option, index) => (
                <Paper
                  component="li"
                  variant="outlined"
                  key={index}
                  sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2 }}
                >
                  <Typography color="primary" variant="overline">
                    {String.fromCharCode(65 + index)}
                  </Typography>
                  <Typography sx={{ overflowWrap: 'anywhere' }}>{option}</Typography>
                </Paper>
              ))}
            </Box>
          )}
          {idea.kind === 'photo_idea' && (
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ alignItems: 'center', color: 'text.secondary' }}
            >
              <PhotoCameraOutlined aria-hidden />
              <Typography>
                Participants respond with a photo. This submission contains a prompt, not an
                uploaded photo.
              </Typography>
            </Stack>
          )}
          {!choices && idea.kind !== 'photo_idea' && (
            <Box sx={{ borderLeft: 3, borderColor: 'secondary.main', pl: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Response format
              </Typography>
              <Typography>
                {idea.options.length
                  ? idea.options.join(' · ')
                  : idea.supported
                    ? 'Written response'
                    : 'Format unavailable'}
              </Typography>
            </Box>
          )}
          {!idea.supported && (
            <Alert severity="warning">
              This response format cannot be accepted by the current publishing contract.
            </Alert>
          )}
          {idea.blocked && <Alert severity="warning">{idea.blocked}</Alert>}
        </Stack>
      </CardContent>
    </Card>
  );
}
