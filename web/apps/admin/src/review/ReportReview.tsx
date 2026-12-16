import type { ReactNode } from 'react';
import { Alert, Box, Card, Divider, Stack, Typography } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { Section } from '../workspace/RecordPrimitives';
import { ProtectedEvidence } from '../connected/ProtectedEvidence';
import { ReportComplaint } from './ReportComplaint';

export const readable = (value: string) => value.replaceAll(/[._]/g, ' ');
export const reportTime = (value: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleString()
    : 'Time unavailable';

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{children}</Typography>
    </Box>
  );
}

export function ReportReview({
  controller,
  item,
  conversation,
  escalation,
  complaint,
  mediaSupplement,
}: {
  controller: EmployeeSessionController;
  item: ModerationRecord;
  conversation: ReactNode;
  escalation: ReactNode;
  complaint?: ReactNode;
  mediaSupplement?: ReactNode;
}) {
  const { report } = item;
  const content =
    report.evidence.text ||
    report.evidence.body ||
    report.evidence.caption ||
    report.evidence.custom_text;
  const context = report.context;
  const decision = report.currentDecision;
  const hasContent =
    report.targetKind !== 'account' || !!content || report.media.length > 0 || !!mediaSupplement;
  return (
    <Stack spacing={3}>
      {escalation}
      <Card
        variant="outlined"
        sx={{
          p: 2.5,
          display: 'grid',
          gridTemplateColumns: hasContent
            ? { '@': 'minmax(0, 1fr)', '@900/report-workspace': 'minmax(0, 1fr) minmax(0, 1fr)' }
            : 'minmax(0, 1fr)',
          gap: 3,
          alignItems: 'start',
        }}
      >
        <Stack spacing={2}>
          {complaint ?? <ReportComplaint item={item} />}
          {hasContent && conversation}
        </Stack>
        {hasContent && (
          <Box
            component="section"
            aria-labelledby="reported-content-title"
            sx={{
              minWidth: 0,
              borderLeft: { '@900/report-workspace': 1 },
              borderColor: 'divider',
              pl: { '@900/report-workspace': 3 },
            }}
          >
            <Stack spacing={2}>
              <Typography id="reported-content-title" component="h2" variant="h6">
                Reported content
              </Typography>
              <ProtectedEvidence
                autoPreview
                embedded
                controller={controller}
                references={report.media}
                restricted={item.restricted}
                title="Reported media"
                description={
                  report.capturedAt ? 'Preserved reported media.' : 'Current authorized media.'
                }
              />
              {mediaSupplement}
              <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>
                {report.targetKind !== 'account' && (
                  <Detail label="Content type">{readable(report.targetKind)}</Detail>
                )}
                <Detail
                  label={report.targetKind === 'account' ? 'Account status' : 'Original content'}
                >
                  {report.capturedAt && !report.originalAvailable
                    ? 'Deleted · review copy retained'
                    : readable(context.content_state) || 'Unavailable'}
                </Detail>
                {context.content_created_at && (
                  <Detail label="Posted">{reportTime(context.content_created_at)}</Detail>
                )}
              </Stack>
              {!report.contentExists && (
                <Alert severity="warning">Reported content is no longer available.</Alert>
              )}
              {content && (
                <Box
                  sx={{
                    p: 2,
                    borderLeft: 3,
                    borderColor: 'primary.main',
                    bgcolor: 'action.hover',
                    borderRadius: 1,
                  }}
                >
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {content}
                  </Typography>
                </Box>
              )}
              {!content &&
                report.targetKind !== 'account' &&
                report.contentExists &&
                !report.media.length && (
                  <Typography color="text.secondary">
                    No content preview was returned for this report.
                  </Typography>
                )}
              {(context.challenge_title ||
                context.daily_event_title ||
                context.audience_label ||
                context.original_audience) && (
                <>
                  <Divider />
                  <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>
                    {context.challenge_title && (
                      <Detail label="Doji">{context.challenge_title}</Detail>
                    )}
                    {context.daily_event_title &&
                      context.daily_event_title !== context.challenge_title && (
                        <Detail label="Event">{context.daily_event_title}</Detail>
                      )}
                    {context.audience_label && (
                      <Detail label="Audience">{context.audience_label}</Detail>
                    )}
                    {context.original_audience &&
                      context.original_audience !== context.audience_label && (
                        <Detail label="Original audience">{context.original_audience}</Detail>
                      )}
                  </Stack>
                </>
              )}
              {report.targetKind !== 'account' && (
                <Typography variant="body2" color="text.secondary">
                  {report.capturedAt
                    ? `Preserved when reported · ${reportTime(report.capturedAt)}`
                    : 'Current content, not a snapshot of what was originally reported.'}
                </Typography>
              )}
            </Stack>
          </Box>
        )}
      </Card>
      {!hasContent && conversation}
      {decision && (
        <Section title="Recorded decision">
          <Stack spacing={2}>
            <Stack direction="row" sx={{ gap: 4, flexWrap: 'wrap' }}>
              <Detail label="Outcome">{readable(decision.action)}</Detail>
              <Detail label="Decision state">{readable(decision.state) || 'Unavailable'}</Detail>
              <Detail label="Policy finding">
                {readable(decision.policy_code) || 'Not recorded'}
              </Detail>
              <Detail label="Severity">{readable(decision.severity) || 'Not recorded'}</Detail>
            </Stack>
            <Detail label="Internal rationale">{decision.rationale || 'Not recorded'}</Detail>
            <Detail label="Member notice">{decision.member_notice || 'Not recorded'}</Detail>
            {decision.account_action && (
              <Detail label="Account action">
                {readable(decision.account_action)}
                {decision.account_action_state
                  ? ` · ${readable(decision.account_action_state)}`
                  : ''}
              </Detail>
            )}
            {decision.restriction_ends_at && (
              <Detail label="Restriction ends">{reportTime(decision.restriction_ends_at)}</Detail>
            )}
            <Typography variant="body2" color="text.secondary">
              Recorded {reportTime(decision.decided_at)}
            </Typography>
          </Stack>
        </Section>
      )}
    </Stack>
  );
}
