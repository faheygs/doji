import { Box, Divider, Stack, Typography } from '@mui/material';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { Person, Section } from '../workspace/RecordPrimitives';
import { readable, reportTime } from './ReportReview';

export function appealOutcomeLabel(status: string) {
  return (
    (
      {
        upheld: 'Decision upheld',
        reversed: 'Decision overturned',
        closed_account_deleted: 'Closed after account deletion',
      } as Record<string, string>
    )[status] || readable(status)
  );
}

export function AppealReview({ item }: { item: ModerationRecord }) {
  const appeal = item.appeal!;
  const decision = appeal.original;
  return (
    <Stack spacing={2.5}>
      <Section title="Appeal statement">
        <Stack component="section" aria-label="Appeal statement" spacing={2}>
          <Person
            name={item.report.subject?.label || 'Account unavailable'}
            secondary={`Submitted ${reportTime(appeal.appeal.submitted_at)}`}
          />
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {appeal.appeal.statement || 'Statement unavailable'}
          </Typography>
        </Stack>
      </Section>
      <Section title="Decision being appealed">
        <Stack component="section" aria-label="Decision being appealed" spacing={2}>
          <Typography component="p" variant="subtitle1">
            {readable(decision.action)}
          </Typography>
          <Person
            name={appeal.history.originalReviewer}
            secondary={reportTime(appeal.history.decidedAt)}
          />
          <Divider />
          {[
            ['Reason for the decision', decision.rationale],
            ['Policy', readable(decision.policy_code)],
            ['Severity', readable(decision.severity)],
            ['Member notice', decision.member_notice],
            ['Account consequence', readable(decision.account_action)],
          ].map(([label, value]) => (
            <Box key={label}>
              <Typography variant="body2" color="text.secondary">
                {label}
              </Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {value || 'Not recorded'}
              </Typography>
            </Box>
          ))}
          {decision.restriction_ends_at && (
            <Box>
              <Typography variant="body2" color="text.secondary">
                Restriction ends
              </Typography>
              <Typography>{reportTime(decision.restriction_ends_at)}</Typography>
            </Box>
          )}
        </Stack>
      </Section>
      {appeal.appeal.status !== 'pending' && (
        <Section title="Appeal outcome">
          <Stack component="section" aria-label="Appeal outcome" spacing={2}>
            <Typography component="p" variant="subtitle1">
              {appealOutcomeLabel(appeal.appeal.status)}
            </Typography>
            {appeal.appeal.status === 'closed_account_deleted' ? (
              <Typography>
                The account was deleted while this appeal was pending. This closure is not an upheld
                or overturned decision.
              </Typography>
            ) : (
              <>
                <Person
                  name={appeal.history.reviewer}
                  secondary={reportTime(appeal.history.reviewedAt)}
                />
                <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {appeal.appeal.review_reason || 'Review reason unavailable'}
                </Typography>
              </>
            )}
          </Stack>
        </Section>
      )}
    </Stack>
  );
}
