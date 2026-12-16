import { useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Menu, MenuItem } from '@mui/material';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { portalKey } from '@doji/portal-data';
import { readModerationRecord, type ModerationRecord } from '@doji/portal-data/moderation-record';
import { ReportRecordLayout } from '../workspace/ReportRecordLayout';
import { ReportCaseSummary } from './ReportCaseSummary';
import { ReportReview } from './ReportReview';
import { ReportUserHistory } from './ReportUserHistory';
import { ReportActivity } from './ReportActivity';
import { ReportConversationPanel, type ConversationPresentation } from './ReportConversationPanel';
import { ReportAssignment } from './ReportAssignment';
import { actionChoices } from '../connected/ModerationFields';
import { ReportDecisionDialog } from './ReportDecisionDialog';
import { pendingReportRequest } from './report-conversation-client';
import { useModerationCommand } from '../connected/useModerationCommand';
import { DecisionRecoveryNotice } from '../connected/DecisionRecoveryNotice';

export function DevelopmentReport({
  controller,
  id,
  back,
}: {
  controller: EmployeeSessionController;
  id: string;
  back: string;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const allowed = !!state.session && state.operator?.capabilities.moderation_read === true;
  const query = useQuery({
    queryKey: state.session
      ? portalKey(state.session, 'safety', { record: 'report', id, area: 'my-work' })
      : ['denied'],
    enabled: allowed,
    refetchOnMount: 'always',
    queryFn: ({ signal }) => readModerationRecord(controller, 'report', id, 'my-work', signal),
  });
  if (!allowed) return <Alert severity="error">Report access is unavailable.</Alert>;
  const denied =
    query.error &&
    typeof query.error === 'object' &&
    'status' in query.error &&
    [401, 403, 404].includes(Number(query.error.status));
  if (query.isError && (!query.data || denied))
    return (
      <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
        Report unavailable.
      </Alert>
    );
  const paused = query.fetchStatus === 'paused';
  if (!query.data && paused)
    return <Alert severity="warning">Connection paused. Reconnect to load the report.</Alert>;
  if (!query.data) return <CircularProgress aria-label="Loading report" />;
  const blocked = query.isError || paused;
  return (
    <>
      {blocked && (
        <Alert
          severity="warning"
          action={
            <Button
              variant="outlined"
              disabled={query.isFetching || paused}
              onClick={() => void query.refetch()}
            >
              Retry
            </Button>
          }
        >
          {paused ? 'Connection paused.' : 'The report could not be refreshed.'} Showing the last
          loaded report. New actions are unavailable until the report refreshes.
        </Alert>
      )}
      <ReportConversationPanel
        controller={controller}
        item={query.data}
        blocked={blocked}
        render={(view) => (
          <ReportPresentation
            controller={controller}
            item={query.data!}
            view={view}
            back={back}
            refreshing={query.isFetching}
            blocked={blocked}
            refresh={() => query.refetch({ throwOnError: true })}
          />
        )}
      >
        {() => null}
      </ReportConversationPanel>
    </>
  );
}

function ReportPresentation({
  controller,
  item,
  view,
  back,
  refreshing,
  blocked,
  refresh,
}: {
  controller: EmployeeSessionController;
  item: ModerationRecord;
  view: ConversationPresentation;
  back: string;
  refreshing: boolean;
  blocked: boolean;
  refresh(): Promise<unknown>;
}) {
  const [tab, setTab] = useState(0);
  const command = useModerationCommand(controller, 'report:' + item.report.id);
  const recoveryLocked =
    !!controller.decisionRecovery && (command.busy || command.blocked || command.uncertain);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const pending = pendingReportRequest(controller);
  const ownDecision =
    pending?.kind === 'decision' && pending.reportId === item.report.id
      ? pending.decision
      : undefined;
  const [decision, setDecision] = useState<string | null>(ownDecision?.action ?? null);
  const actor = controller.getSnapshot().operator;
  const { report } = item;
  const canDecide =
    !recoveryLocked &&
    !blocked &&
    view.mode !== 'unavailable' &&
    !pending &&
    report.assignedTo === actor?.user_id &&
    actor?.capabilities.moderation_write === true &&
    (!item.restricted ||
      (actor.capabilities.legal_read === true && actor.capabilities.restricted_review === true));
  const choices = actionChoices(item).filter(
    ([action]) =>
      (view.mode !== 'waiting' || action === 'escalate_restricted') &&
      (action !== 'escalate_restricted' ||
        (actor?.capabilities.legal_read === true && actor.capabilities.restricted_review === true)),
  );
  const label = (action: string) =>
    action === 'no_violation'
      ? 'Close without action'
      : (choices.find(([key]) => key === action)?.[1] ?? 'Review action');
  const status =
    view.mode === 'unavailable'
      ? 'Unavailable'
      : view.mode === 'waiting'
        ? 'Information needed'
        : report.summary.status !== 'pending'
          ? 'Completed'
          : report.assignedTo
            ? 'In progress'
            : 'Pending';
  // The first render waits for the workflow reads; a later background refresh
  // keeps this mounted, including its tab and any in-progress dialog.
  if (view.loading) return <CircularProgress aria-label="Loading report review" />;
  return (
    <>
      {controller.decisionRecovery && (
        <DecisionRecoveryNotice command={command} refresh={refresh} />
      )}
      <ReportAssignment
        controller={controller}
        item={item}
        blocked={blocked || recoveryLocked}
        render={(assignment) => (
          <ReportRecordLayout
            casePanel
            persistentReview
            reference={report.reference ?? report.id}
            title={report.summary.reason_label || 'Content report'}
            description={'Report · ' + (report.reference ?? report.id)}
            back={back}
            tab={tab}
            setTab={setTab}
            tabLabels={['Review', 'Related cases', 'Activity']}
            action={
              !report.assignedTo && report.summary.status === 'pending' ? (
                assignment.trigger
              ) : (
                <>
                  <Button
                    variant="contained"
                    endIcon={<KeyboardArrowDown />}
                    disabled={
                      recoveryLocked ||
                      blocked ||
                      (!view.canRequest && !view.canEscalate && !(canDecide && choices.length))
                    }
                    aria-haspopup="menu"
                    aria-expanded={!!anchor}
                    aria-controls={anchor ? 'live-report-actions' : undefined}
                    onClick={(e) => setAnchor(e.currentTarget)}
                  >
                    Actions
                  </Button>
                  <Menu
                    id="live-report-actions"
                    anchorEl={anchor}
                    open={!!anchor && !blocked && !recoveryLocked}
                    onClose={() => setAnchor(null)}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                  >
                    {view.canRequest && (
                      <MenuItem
                        onClick={() => {
                          setAnchor(null);
                          view.openRequest();
                        }}
                      >
                        {view.requestLabel}
                      </MenuItem>
                    )}
                    {view.canEscalate && (
                      <MenuItem
                        onClick={() => {
                          setAnchor(null);
                          view.openEscalation();
                        }}
                      >
                        {view.escalationLabel}
                      </MenuItem>
                    )}
                    {canDecide &&
                      choices.map(([action]) => (
                        <MenuItem
                          key={action}
                          onClick={() => {
                            setAnchor(null);
                            setDecision(action);
                          }}
                        >
                          {label(action)}
                        </MenuItem>
                      ))}
                  </Menu>
                </>
              )
            }
            summary={<ReportCaseSummary item={item} status={status} owner={assignment.control} />}
            panels={[
              <ReportReview
                key="review"
                controller={controller}
                item={item}
                escalation={view.escalationSummary}
                conversation={view.history}
              />,
              <ReportUserHistory
                key={report.id}
                item={item}
                controller={controller}
                active={tab === 1}
              />,
              <ReportActivity
                key="activity"
                item={item}
                information={view.information}
                openConversation={() => setTab(0)}
              />,
            ]}
          />
        )}
      />
      {decision && (
        <ReportDecisionDialog
          key={decision}
          controller={controller}
          recovery={controller.decisionRecovery ? command : undefined}
          item={item}
          action={decision}
          label={label(decision)}
          allowed={canDecide && choices.some(([action]) => action === decision)}
          refreshing={refreshing}
          refresh={refresh}
          close={() => {
            setDecision(null);
            setTab(0);
          }}
        />
      )}
    </>
  );
}
