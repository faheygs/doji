import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { SafetyRecord } from '@doji/portal-data/safety-record';
import { readModerationRecord } from '@doji/portal-data/moderation-record';
import { Section } from '../workspace/RecordPrimitives';
import { ReviewField } from './DevelopmentReviewParts';
import { DevelopmentRemovalConversation } from './DevelopmentRemovalConversation';
import { RemovalComplaint } from './RemovalComplaint';
import { ReportReview } from './ReportReview';
import { ReportUserHistory } from './ReportUserHistory';

function useLinkedReport(controller: EmployeeSessionController, item: SafetyRecord) {
  const session = controller.getSnapshot().session!;
  const area = item.queue === 'restricted_safety' ? 'restricted-safety' : 'trust-safety';
  return useQuery({
    queryKey: portalKey(session, 'safety', { record: 'report', id: item.reportId ?? '', area }),
    enabled: !!item.reportId,
    queryFn: ({ signal }) =>
      readModerationRecord(controller, 'report', item.reportId!, area, signal),
    refetchOnMount: 'always',
  });
}
export function DevelopmentRemovalReview({
  item,
  controller,
}: {
  item: SafetyRecord;
  controller: EmployeeSessionController;
}) {
  const query = useLinkedReport(controller, item);
  const conversation = <DevelopmentRemovalConversation item={item} />;
  return (
    <Stack spacing={3}>
      {query.data && !query.isError ? (
        <ReportReview
          controller={controller}
          item={query.data}
          complaint={<RemovalComplaint item={item} />}
          conversation={conversation}
          escalation={null}
        />
      ) : (
        <Section title="Review">
          <Stack spacing={2}>
            <RemovalComplaint item={item} />
            {!item.reportId ? (
              <Alert severity="info">
                {item.closedAt
                  ? 'No content was linked to this request.'
                  : item.state === 'needs_information'
                    ? 'No content is linked yet. Waiting for the requester’s response.'
                    : 'No content is linked yet. The assigned reviewer can identify it from Actions.'}
              </Alert>
            ) : query.isError ? (
              <Alert
                severity="error"
                action={<Button onClick={() => void query.refetch()}>Retry</Button>}
              >
                Could not verify linked content. This does not establish removal.
              </Alert>
            ) : (
              <CircularProgress aria-label="Loading reported content" />
            )}
            {conversation}
          </Stack>
        </Section>
      )}
      <Section title={item.closedAt ? 'Request outcome' : 'Removal verification'}>
        <Stack spacing={2}>
          {!item.closedAt && (
            <Typography color="text.secondary">
              Review the linked report before recording removal. A missing original alone does not
              verify removal.
            </Typography>
          )}
          {item.reportId && (
            <Button
              variant="outlined"
              component={Link}
              sx={{ alignSelf: 'flex-start' }}
              to={`/moderation/removal-requests/report/${item.reportId}?request=${item.id}`}
            >
              Review linked report
            </Button>
          )}
          {item.closedAt && (
            <ReviewField label="Response to requester">{item.response}</ReviewField>
          )}
          {(!item.closedAt || item.state === 'removed') && (
            <>
              <ReviewField label="Access revocation verification">
                {item.accessReview || 'Not recorded'}
              </ReviewField>
              {item.request.detail === 'nonconsensual_intimate_images' && (
                <ReviewField label="Identical-copy review">
                  {item.copiesReview || 'Not recorded'}
                </ReviewField>
              )}
            </>
          )}
        </Stack>
      </Section>
    </Stack>
  );
}
export function DevelopmentRemovalRelatedCases({
  controller,
  item,
  active,
}: {
  controller: EmployeeSessionController;
  item: SafetyRecord;
  active: boolean;
}) {
  const query = useLinkedReport(controller, item);
  if (!item.reportId)
    return <Typography>Identify the reported content to view related cases.</Typography>;
  if (query.isError)
    return (
      <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
        Related cases could not be authorized.
      </Alert>
    );
  if (!query.data) return <CircularProgress aria-label="Loading related case access" />;
  return (
    <ReportUserHistory controller={controller} item={query.data} active={active} />
  );
}
