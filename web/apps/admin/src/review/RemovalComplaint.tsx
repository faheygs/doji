import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  CardHeader,
  Stack,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import ExpandMore from '@mui/icons-material/ExpandMore';
import type { SafetyRecord } from '@doji/portal-data/safety-record';
import { Person } from '../workspace/RecordPrimitives';
import { ReviewField } from './DevelopmentReviewParts';

/** The requester's original statement is separate from staff notes and replies. */
export function RemovalComplaint({ item }: { item: SafetyRecord }) {
  return (
    <Stack component="section" aria-labelledby="removal-complaint-title" spacing={2}>
      <CardHeader
        title="Removal request"
        subheader={`Received ${new Date(item.receivedAt).toLocaleString()}`}
        slotProps={{ title: { id: 'removal-complaint-title', component: 'h2', variant: 'h6' } }}
        sx={{ p: 0 }}
      />
      <ReviewField label="Requested by">
        <Person name={item.request.name || 'Name not supplied'} size={32} />
      </ReviewField>
      <ReviewField label="Relationship to reported content">
        {(
          {
            depicted: 'Person affected',
            representative: 'Authorized representative',
            witness: 'Witness',
          } as Record<string, string>
        )[item.request.relationship] || item.request.relationship}
      </ReviewField>
      <Box
        component="blockquote"
        sx={(theme) => ({
          m: 0,
          p: 2,
          borderLeft: 3,
          borderColor: 'primary.main',
          borderRadius: 1,
          bgcolor: alpha(theme.palette.primary.main, 0.055),
        })}
      >
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Requester’s statement
        </Typography>
        <Typography
          sx={{
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            maxWidth: '78ch',
            lineHeight: 1.6,
          }}
        >
          {item.request.statement || 'No statement supplied.'}
        </Typography>
      </Box>
      <ReviewField label="Reported location">{item.request.location}</ReviewField>
      <Accordion disableGutters variant="outlined">
        <AccordionSummary
          expandIcon={<ExpandMore />}
          id="request-submission-details"
          aria-controls="request-submission-fields"
        >
          <Typography>Submission details</Typography>
        </AccordionSummary>
        <AccordionDetails id="request-submission-fields">
          <Stack spacing={2}>
            <ReviewField label="Contact">{item.request.contact}</ReviewField>
            <ReviewField label="Signature">{item.request.signature}</ReviewField>
          </Stack>
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
}
