import { List, ListItem, Stack, Typography } from '@mui/material';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { Person, Section } from '../workspace/RecordPrimitives';
import { ReportActivity } from './ReportActivity';
import { reportTime } from './ReportReview';
import { appealOutcomeLabel } from './AppealReview';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { ModerationAssignmentHistory } from './ModerationAssignmentHistory';

export function AppealActivity({
  item,
  controller,
}: {
  item: ModerationRecord;
  controller: EmployeeSessionController;
}) {
  const appeal = item.appeal!;
  const events = [
    {
      label: 'Original decision recorded',
      actor: appeal.history.originalReviewer,
      at: appeal.history.decidedAt,
    },
    {
      label: 'Appeal submitted',
      actor: item.report.subject?.label || 'Account unavailable',
      at: appeal.history.submittedAt,
    },
    ...(appeal.appeal.status === 'pending'
      ? []
      : [
          {
            label: appealOutcomeLabel(appeal.appeal.status),
            actor:
              appeal.appeal.status === 'closed_account_deleted'
                ? 'System'
                : appeal.history.reviewer,
            at: appeal.history.reviewedAt,
          },
        ]),
  ];
  return (
    <Stack spacing={3}>
      <Section title="Appeal activity">
        <List disablePadding aria-label="Appeal activity">
          {events.map((event) => (
            <ListItem key={event.label} divider disableGutters sx={{ py: 2 }}>
              <Stack spacing={1}>
                <Typography variant="subtitle1" component="p">
                  {event.label}
                </Typography>
                <Person name={event.actor} secondary={reportTime(event.at)} />
              </Stack>
            </ListItem>
          ))}
        </List>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Decision and appeal reasons are shown in Review.
        </Typography>
      </Section>
      <ModerationAssignmentHistory
        controller={controller}
        kind="appeal"
        id={appeal.id}
      />
      <Typography variant="body2" color="text.secondary">
        Linked report history below covers staff actions. Reporter replies are available in the
        original report.
      </Typography>
      <ReportActivity
        item={item}
        title="Linked report staff activity"
        information={{ unavailable: false, hasMore: false, rows: [] }}
      />
    </Stack>
  );
}
