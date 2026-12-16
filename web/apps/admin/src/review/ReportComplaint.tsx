import { Box, Card, CardContent, CardHeader, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { Person } from '../workspace/RecordPrimitives';
import { SystemReportObservation } from './SystemReportObservation';

export function ReportComplaint({ item }: { item: ModerationRecord }) {
  const { report } = item;
  if (report.systemObservation) return <SystemReportObservation item={item} />;
  const received = new Date(report.summary.created_at);
  const reason =
    report.summary.reason_detail_label || report.summary.reason_label || 'Reason not provided';
  return (
    <Card
      variant="outlined"
      component="section"
      aria-labelledby="report-summary-title"
      className="doji-record-enter"
      sx={{ border: 0, boxShadow: 'none', bgcolor: 'transparent' }}
    >
      <CardHeader
        title="Complaint"
        subheader={
          Number.isFinite(received.getTime())
            ? `Received ${received.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`
            : 'Received time unavailable'
        }
        slotProps={{ title: { id: 'report-summary-title', component: 'h2', variant: 'h6' } }}
        sx={{ p: 0 }}
      />
      <CardContent sx={{ p: 0, pt: 2, '&:last-child': { pb: 0 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gap: 2,
            alignItems: 'start',
          }}
        >
          <Stack direction="row" useFlexGap sx={{ gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" color="text.secondary" component="p" sx={{ mb: 0.75 }}>
                Reported by
              </Typography>
              <Person name={report.reporter?.label || 'Reporter unavailable'} size={32} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" color="text.secondary" component="p" sx={{ mb: 0.75 }}>
                Reported account
              </Typography>
              <Person
                name={report.subject?.label || 'Account unavailable'}
                size={32}
                {...(report.targetKind === 'account'
                  ? {
                      secondary: `Account status: ${report.context.content_state || 'Unavailable'}`,
                    }
                  : {})}
              />
            </Box>
            <Box sx={{ width: '100%' }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                Reported reason
              </Typography>
              <Typography variant="subtitle1" component="p">
                {reason}
              </Typography>
            </Box>
          </Stack>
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
              Reporter’s statement
            </Typography>
            <Typography
              sx={{
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                maxWidth: '78ch',
                lineHeight: 1.6,
              }}
            >
              {report.reporterStatement === null
                ? 'Original reporter statement unavailable.'
                : report.reporterStatement || 'No additional statement provided.'}
            </Typography>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
