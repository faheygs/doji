import { useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Stack } from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { ideaActivityTitle, readIdeaRecord } from '@doji/portal-data/idea-record';
import { ReportRecordLayout } from '../workspace/ReportRecordLayout';
import { Section } from '../workspace/RecordPrimitives';
import { DevelopmentIdeaPreview, ideaFormats } from './DevelopmentIdeaPreview';
import { useIdeaCommand } from '../connected/useIdeaCommand';
import { ModerationAssignment } from './ModerationAssignment';
import { ModerationAssignmentHistory } from './ModerationAssignmentHistory';
import { DevelopmentIdeaActions } from './DevelopmentIdeaActions';
import { ReviewActivity, ReviewField } from './DevelopmentReviewParts';

const decisions: Record<string, string> = {
  pending: 'Pending review',
  approved: 'Accepted',
  rejected: 'Rejected',
};
export function DevelopmentIdeaRecord({
  controller,
  id,
  back,
}: {
  controller: EmployeeSessionController;
  id: string;
  back: string;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [tab, setTab] = useState(0);
  const [ownershipBusy, setOwnershipBusy] = useState(false);
  const command = useIdeaCommand(controller, id);
  const allowed = !!state.session && state.operator?.capabilities.operations_read === true;
  const query = useQuery({
    queryKey: state.session
      ? portalKey(state.session, 'work', { record: 'suggestion', id })
      : ['denied'],
    enabled: allowed,
    refetchOnMount: 'always',
    queryFn: ({ signal }) => readIdeaRecord(controller, id, signal),
  });
  const refresh = async () => {
    const result = await query.refetch();
    return result.isError ? undefined : result.data;
  };
  if (!allowed) return <Alert severity="error">Submitted Doji access is unavailable.</Alert>;
  if (!query.data)
    return query.isError ? (
      <Alert severity="error" action={<Button onClick={() => void refresh()}>Retry</Button>}>
        Could not load this Doji.
      </Alert>
    ) : (
      <CircularProgress aria-label="Loading submitted Doji" />
    );
  const data = query.data,
    { idea, owner } = data;
  const locked = query.isError || command.busy || command.blocked || command.uncertain;
  return (
    <Stack spacing={2}>
      {query.isError && (
        <Alert severity="error" action={<Button onClick={() => void refresh()}>Retry</Button>}>
          Could not refresh this Doji. Actions are paused.
        </Alert>
      )}
      {command.message && (
        <Alert severity={command.blocked || command.uncertain ? 'warning' : 'info'}>
          {command.message}
        </Alert>
      )}
      {command.uncertain && (
        <Button variant="contained" disabled={command.busy} onClick={() => void command.submit()}>
          Retry identical action
        </Button>
      )}
      {command.blocked && (
        <Button
          variant="outlined"
          onClick={() =>
            void refresh().then((fresh) => {
              if (fresh) command.refreshed();
            })
          }
        >
          Refresh record
        </Button>
      )}
      <ReportRecordLayout
        casePanel
        persistentReview
        reference={idea.reference ?? idea.id}
        title={ideaFormats[idea.kind] ?? idea.kind}
        description="Submitted Doji"
        back={back}
        detailLabels={['Doji details', 'Doji ID', 'Doji type']}
        tab={tab}
        setTab={setTab}
        tabLabels={['Review', 'Activity']}
        action={
          owner.assignedTo && idea.status === 'pending' ? (
            <DevelopmentIdeaActions
              data={data}
              actor={state.operator!}
              command={command}
              refresh={refresh}
              disabled={query.isError || ownershipBusy}
            />
          ) : null
        }
        summary={
          <Stack spacing={2}>
            <ReviewField label="Status">
              {idea.status === 'pending' && owner.assignedTo
                ? 'In progress'
                : decisions[idea.status]}
            </ReviewField>
            <ReviewField label="Submitted">
              {idea.createdAt ? new Date(idea.createdAt).toLocaleString() : 'Unavailable'}
            </ReviewField>
            <ModerationAssignment
              controller={controller}
              kind="suggestion"
              id={id}
              disabled={locked}
              onBusy={setOwnershipBusy}
            />
          </Stack>
        }
        panels={[
          <Stack key="review" spacing={3}>
            <DevelopmentIdeaPreview idea={idea} />
            {idea.note && (
              <Section title="Latest decision">
                <Stack spacing={2}>
                  <ReviewField label="Outcome">
                    {idea.status === 'pending' ? 'Reopened for review' : decisions[idea.status]}
                  </ReviewField>
                  <ReviewField label="Response to member">{idea.note}</ReviewField>
                  {idea.reviewer && <ReviewField label="Reviewed by">{idea.reviewer}</ReviewField>}
                </Stack>
              </Section>
            )}
            {idea.challengeId && (
              <Section title="Selection status">
                <Stack spacing={2}>
                  <ReviewField label="Eligible pool">
                    {idea.poolActive ? 'Active' : 'Inactive'}
                  </ReviewField>
                  <ReviewField label="Scheduled">
                    {idea.scheduledAt
                      ? new Date(idea.scheduledAt).toLocaleString()
                      : 'Not scheduled'}
                  </ReviewField>
                </Stack>
              </Section>
            )}
          </Stack>,
          <Stack key="activity" spacing={2}>
            <ReviewActivity
              emptyMessage="No decisions recorded yet."
              limit={idea.activity ? 30 : 20}
              entries={
                idea.activity
                  ? idea.activity
                      .filter(
                        (entry) =>
                          !['assigned', 'reassigned', 'assignment_cleared'].includes(entry.action),
                      )
                      .map((entry) => ({
                        id: entry.id,
                        title: entry.owner
                          ? `${entry.action === 'reassigned' ? 'Reassigned' : 'Assigned'} to ${entry.owner}`
                          : ideaActivityTitle(entry.action),
                        at: entry.at,
                        note: entry.reason,
                        actor: entry.actor,
                      }))
                  : idea.history.map((entry) => ({
                      id: entry.id,
                      title: ideaActivityTitle(entry.action),
                      at: entry.at,
                      note: entry.reason,
                      actor: entry.role ? `Reviewer role: ${entry.role}` : undefined,
                    }))
              }
            />
            <ModerationAssignmentHistory
              controller={controller}
              kind="suggestion"
              id={id}
            />
          </Stack>,
        ]}
      />
    </Stack>
  );
}
