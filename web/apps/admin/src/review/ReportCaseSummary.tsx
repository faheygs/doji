import type { ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';

export function ReportCaseSummary({
  item,
  status,
  owner,
}: {
  item: ModerationRecord;
  status: string;
  owner: ReactNode;
}) {
  return (
    <Stack spacing={1.5}>
      {item.report.systemObservation && (
        <Box>
          <Typography variant="caption" color="text.secondary">
            Source
          </Typography>
          <Typography component="p" variant="subtitle1">
            System flagged
          </Typography>
        </Box>
      )}
      <Box role="status" aria-live="polite">
        <Typography variant="caption" color="text.secondary">
          Status
        </Typography>
        <Typography component="p" variant="subtitle1" sx={{ fontWeight: 700 }}>
          {status}
        </Typography>
      </Box>
      <Box>
        <Typography variant="caption" color="text.secondary">
          Priority
        </Typography>
        <Typography component="p" variant="subtitle1">
          {{ normal: 'Standard', high: 'High', critical: 'Critical' }[
            item.report.summary.priority
          ] ?? item.report.summary.priority}
        </Typography>
      </Box>
      <Box sx={{ minWidth: 0, pt: 0.5 }}>{owner}</Box>
      {item.restricted && <Typography color="warning.main">Restricted safety review</Typography>}
    </Stack>
  );
}
