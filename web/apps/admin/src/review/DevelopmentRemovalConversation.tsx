import { Alert, Box, Divider, Stack, Typography } from '@mui/material';
import type { SafetyRecord } from '@doji/portal-data/safety-record';
import { Section } from '../workspace/RecordPrimitives';

export function DevelopmentRemovalConversation({ item }: { item: SafetyRecord }) {
  const replies = item.replies;
  if (item.repliesEnabled && !replies?.length && item.state !== 'needs_information') return null;
  return (
    <Section title="Requester conversation">
      <Stack spacing={2}>
        {!item.repliesEnabled && (
          <Alert severity="info">Requester replies are not connected on this server.</Alert>
        )}
        {item.state === 'needs_information' && (
          <Box sx={{ borderLeft: 3, borderColor: 'primary.main', pl: 2 }}>
            <Typography variant="subtitle2">Waiting for requester</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {item.response}
            </Typography>
          </Box>
        )}
        {replies?.length ? (
          <Stack
            spacing={2}
            divider={<Divider />}
            sx={{ maxHeight: 480, overflowY: 'auto', pr: 1 }}
          >
            {[...replies].reverse().map((entry) => (
              <Stack key={entry.id} spacing={1.5}>
                <Box>
                  <Typography variant="subtitle2">
                    {entry.requestedBy} requested information
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(entry.requestedAt).toLocaleString()}
                  </Typography>
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {entry.question}
                  </Typography>
                </Box>
                <Box
                  sx={{
                    bgcolor: 'action.hover',
                    borderLeft: 3,
                    borderColor: 'secondary.main',
                    p: 2,
                  }}
                >
                  <Typography variant="subtitle2">
                    {item.request.name || 'Requester'} replied
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(entry.at).toLocaleString()}
                  </Typography>
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {entry.body}
                  </Typography>
                </Box>
              </Stack>
            ))}
          </Stack>
        ) : item.repliesEnabled && item.state !== 'needs_information' ? (
          <Typography color="text.secondary">No information exchanges yet.</Typography>
        ) : null}
        {replies?.length === 30 && <Typography variant="caption">Latest 30 exchanges.</Typography>}
      </Stack>
    </Section>
  );
}
