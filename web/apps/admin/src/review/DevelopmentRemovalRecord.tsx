import { useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
} from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readSafetyRecord } from '@doji/portal-data/safety-record';
import { ReportRecordLayout } from '../workspace/ReportRecordLayout';
import { useSafetyCommand } from '../connected/useSafetyCommand';
import { useSafetyReport } from '../connected/useSafetyReport';
import { SafetyTarget } from '../connected/SafetyTarget';
import { DevelopmentRemovalOwner } from './DevelopmentRemovalOwner';
import { DevelopmentRemovalAssignment } from './DevelopmentRemovalAssignment';
import { DevelopmentRemovalActions } from './DevelopmentRemovalActions';
import {
  DevelopmentRemovalReview,
  DevelopmentRemovalRelatedCases,
} from './DevelopmentRemovalReview';
import { ReviewActivity, ReviewField, removalHistoryLabel } from './DevelopmentReviewParts';

const statuses: Record<string, string> = {
  received: 'Pending review',
  reviewing: 'In progress',
  needs_information: 'Information needed',
  removed: 'Completed · removal verified',
  not_actionable: 'Closed without removal',
};
export function DevelopmentRemovalRecord({
  controller,
  id,
  back,
}: {
  controller: EmployeeSessionController;
  id: string;
  back: string;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [tab, setTab] = useState(0),
    [identify, setIdentify] = useState(false);
  const command = useSafetyCommand(controller, id),
    report = useSafetyReport(controller, id);
  const allowed = !!state.session && state.operator?.capabilities.moderation_read === true;
  const query = useQuery({
    queryKey: state.session
      ? portalKey(state.session, 'safety', { record: 'external_intake', id, area: 'my-work' })
      : ['denied'],
    enabled: allowed,
    refetchOnMount: 'always',
    queryFn: ({ signal }) => readSafetyRecord(controller, id, signal),
  });
  const refresh = async () => {
    const result = await query.refetch();
    return result.isError ? undefined : result.data;
  };
  if (!allowed) return <Alert severity="error">Removal request access is unavailable.</Alert>;
  if (!query.data)
    return query.isError ? (
      <Alert severity="error" action={<Button onClick={() => void refresh()}>Retry</Button>}>
        Could not load this request.
      </Alert>
    ) : (
      <CircularProgress aria-label="Loading removal request" />
    );
  const item = query.data,
    actor = state.operator!;
  const reportLocked = report.busy || report.uncertain || report.blocked;
  const locked =
    query.isError || command.busy || command.blocked || command.uncertain || reportLocked;
  const mayIdentify =
    item.canWrite &&
    !item.closedAt &&
    !item.reportId &&
    item.state !== 'needs_information' &&
    item.assignedTo === actor.user_id &&
    actor.capabilities.moderation_write;
  return (
    <Stack spacing={2}>
      {query.isError && (
        <Alert severity="error" action={<Button onClick={() => void refresh()}>Retry</Button>}>
          Could not refresh this request. Actions are paused.
        </Alert>
      )}
      {command.message && (
        <Alert severity={command.uncertain || command.blocked ? 'warning' : 'info'}>
          {command.message}
        </Alert>
      )}
      {command.uncertain && (
        <Button
          variant="contained"
          disabled={command.busy}
          onClick={() => void command.submit()}
        >
          Retry identical action
        </Button>
      )}
      {command.blocked && (
        <Button
          variant="outlined"
          onClick={() => void refresh().then((fresh) => command.refreshed(fresh))}
        >
          Refresh record
        </Button>
      )}
      {report.message && (
        <Alert severity={report.uncertain || report.blocked ? 'warning' : 'info'}>
          {report.message}
        </Alert>
      )}
      {report.uncertain && (
        <Button variant="contained" disabled={report.busy} onClick={() => void report.submit()}>
          Retry identical report creation
        </Button>
      )}
      {report.blocked && (
        <Button
          variant="outlined"
          onClick={() =>
            void refresh().then((fresh) => {
              if (fresh) report.reset();
            })
          }
        >
          Refresh content inspection
        </Button>
      )}
      <ReportRecordLayout
        casePanel
        persistentReview
        reference={item.reference ?? item.id}
        title={item.detail || item.reason}
        description="Removal request"
        back={back}
        detailLabels={['Request details', 'Request ID', 'Reported category']}
        tab={tab}
        setTab={setTab}
        tabLabels={['Review', 'Related cases', 'Activity']}
        summary={
          <Stack spacing={2}>
            <ReviewField label="Status">{statuses[item.state]}</ReviewField>
            {item.escalatedAt && (
              <ReviewField label="Escalation">
                Urgent · {new Date(item.escalatedAt).toLocaleString()}
              </ReviewField>
            )}
            <ReviewField label="Review deadline">
              {new Date(item.deadlineAt).toLocaleString()}
            </ReviewField>
            {item.state === 'needs_information' && (
              <Alert severity="info">Waiting for requester. The deadline is unchanged.</Alert>
            )}
            {item.ownershipEnabled ? (
              <DevelopmentRemovalAssignment
                controller={controller}
                item={item}
                actor={actor}
                command={command}
                disabled={locked}
              />
            ) : (
              <DevelopmentRemovalOwner
                item={item}
                actor={actor}
                command={command}
                disabled={locked}
              />
            )}
          </Stack>
        }
        action={
          item.assignedTo ? (
            <DevelopmentRemovalActions
              item={item}
              actor={actor}
              command={command}
              refresh={refresh}
              disabled={query.isError || reportLocked}
              {...(mayIdentify ? { identify: () => setIdentify(true) } : {})}
            />
          ) : null
        }
        panels={[
          <DevelopmentRemovalReview key="review" controller={controller} item={item} />,
          <DevelopmentRemovalRelatedCases
            key="related"
            controller={controller}
            item={item}
            active={tab === 1}
          />,
          <ReviewActivity
            key="activity"
            limit={30}
            entries={item.history.map((entry) => ({
              id: entry.id,
              title:
                removalHistoryLabel(entry.action) +
                (entry.nextOwner && ['assigned', 'reassigned'].includes(entry.action)
                  ? ` to ${entry.nextOwner}`
                  : ''),
              at: entry.at,
              note: entry.note,
              response: entry.message,
              actor: entry.actor || undefined,
            }))}
          />,
        ]}
      />
      <Dialog
        open={identify}
        fullWidth
        maxWidth="md"
        aria-labelledby="removal-target-title"
        onClose={() => {
          if (!report.busy && !report.uncertain) setIdentify(false);
        }}
      >
        <DialogTitle id="removal-target-title">Identify reported content</DialogTitle>
        <DialogContent dividers>
          {mayIdentify ? (
            <SafetyTarget
              key={item.revision + ':' + report.generation}
              controller={controller}
              item={item}
              command={report}
              refresh={refresh}
              disabled={locked}
            />
          ) : (
            <Alert severity="info">
              The case changed. Review its current linked content and ownership.
            </Alert>
          )}
          {report.message && (
            <Alert severity={report.uncertain || report.blocked ? 'warning' : 'info'}>
              {report.message}
            </Alert>
          )}
          {report.uncertain && (
            <Button variant="contained" disabled={report.busy} onClick={() => void report.submit()}>
              Retry identical report creation
            </Button>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            disabled={report.busy || report.uncertain}
            onClick={() => setIdentify(false)}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
