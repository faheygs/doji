import { useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Link as MuiLink, Stack, Typography } from '@mui/material';
import { Link, useLocation } from 'react-router-dom';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readModerationRecord } from '@doji/portal-data/moderation-record';
import { ReportRecordLayout } from '../workspace/ReportRecordLayout';
import { Person } from '../workspace/RecordPrimitives';
import { ReportReview, readable } from './ReportReview';
import { AppealActivity } from './AppealActivity';
import { AppealReview, appealOutcomeLabel } from './AppealReview';
import { AppealActions } from './AppealActions';
import { ReportComplaint } from './ReportComplaint';
import { ProtectedEvidence } from '../connected/ProtectedEvidence';

export function DevelopmentAppeal({
  controller,
  id,
  back,
}: {
  controller: EmployeeSessionController;
  id: string;
  back: string;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const location = useLocation();
  const [tab, setTab] = useState(0);
  const allowed = !!state.session && state.operator?.capabilities.moderation_read === true;
  const query = useQuery({
    enabled: allowed,
    queryKey: state.session
      ? portalKey(state.session, 'safety', { record: 'appeal', id, area: 'my-work' })
      : ['denied-appeal'],
    queryFn: ({ signal }) => readModerationRecord(controller, 'appeal', id, 'my-work', signal),
    refetchOnMount: 'always',
  });
  const backLink = (
    <Button
      component={Link}
      to={back}
      state={location.state}
      variant="outlined"
      sx={{ alignSelf: 'flex-start' }}
    >
      Back
    </Button>
  );
  if (!allowed)
    return (
      <Stack spacing={2}>
        {backLink}
        <Alert severity="error">Appeal access is unavailable.</Alert>
      </Stack>
    );
  if (query.isError && !query.data)
    return (
      <Stack spacing={2}>
        {backLink}
        <Alert
          severity="error"
          action={
            <Button variant="outlined" onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        >
          Appeal unavailable.
        </Alert>
      </Stack>
    );
  if (query.fetchStatus === 'paused' && !query.data)
    return (
      <Stack spacing={2}>
        {backLink}
        <Alert severity="warning">Connection paused. Reconnect to load the appeal.</Alert>
      </Stack>
    );
  if (!query.data?.appeal) return <CircularProgress aria-label="Loading appeal" />;
  const item = query.data,
    appeal = item.appeal!;
  const reported = new Set(
    item.report.media.filter((ref) => ref.path).map((ref) => `${ref.bucket}/${ref.path}`),
  );
  // Exact decision archives remain distinct from intake snapshots; identical objects render once.
  const decisionMedia = (appeal.preserved.length ? appeal.preserved : appeal.originalMedia).filter(
    (ref) => !ref.path || !reported.has(`${ref.bucket}/${ref.path}`),
  );
  const status =
    appeal.appeal.status === 'pending'
      ? item.owner?.assigned_to
        ? 'In progress'
        : 'Pending'
      : appealOutcomeLabel(appeal.appeal.status);
  const reportSearch = new URLSearchParams(location.search);
  reportSearch.set('appeal', appeal.id);
  return (
    <ReportRecordLayout
      casePanel
      persistentReview
      detailLabels={['Appeal details', 'Appeal ID', 'Reported category']}
      reference={appeal.reference ?? appeal.id}
      title={item.report.summary.reason_label || 'Not recorded'}
      description="Moderation appeal"
      back={back}
      tab={tab}
      setTab={setTab}
      tabLabels={['Review', 'Original complaint', 'Activity']}
      summary={
        <Stack spacing={2}>
          <div>
            <Typography variant="caption" color="text.secondary">
              Status
            </Typography>
            <Typography>{status}</Typography>
          </div>
          {(appeal.appeal.status !== 'pending' ||
            state.operator?.capabilities.moderation_write !== true ||
            (item.restricted &&
              (state.operator?.capabilities.legal_read !== true ||
                state.operator?.capabilities.restricted_review !== true))) && (
            <div>
              <Typography variant="caption" color="text.secondary">
                Owner
              </Typography>
              <Person
                name={
                  item.owner?.assigned_to
                    ? item.owner.owner_label || 'Employee name unavailable'
                    : 'Unassigned'
                }
              />
            </div>
          )}
          <div>
            <Typography variant="caption" color="text.secondary">
              Queue
            </Typography>
            <Typography>{item.restricted ? 'Restricted' : 'Standard'}</Typography>
          </div>
          <div>
            <Typography variant="caption" color="text.secondary">
              Original report
            </Typography>
            <Typography>
              <MuiLink
                component={Link}
                to={`/moderation/reports/${item.report.id}?${reportSearch}`}
                state={location.state}
              >
                {item.report.reference ?? item.report.id}
              </MuiLink>
            </Typography>
          </div>
        </Stack>
      }
      action={
        <AppealActions
          controller={controller}
          item={item}
          refreshing={query.isFetching || query.isError || query.fetchStatus === 'paused'}
          refresh={async () => {
            const result = await query.refetch();
            return result.isError ? undefined : result.data;
          }}
        />
      }
      panels={[
        <Stack key="review" spacing={2.5}>
          {query.isError && (
            <Alert
              severity="warning"
              action={
                <Button variant="outlined" onClick={() => void query.refetch()}>
                  Retry
                </Button>
              }
            >
              The appeal could not be refreshed. Shown details may be outdated; actions are paused.
            </Alert>
          )}
          {query.fetchStatus === 'paused' && (
            <Alert severity="warning">
              Connection paused. Actions will resume after the appeal is reverified.
            </Alert>
          )}
          {appeal.appeal.status === 'pending' && !appeal.canReview && (
            <Alert severity="warning">
              Appeal review is unavailable:{' '}
              {readable(appeal.blockedReason) || 'server eligibility denied'}.
            </Alert>
          )}
          <ReportReview
            controller={controller}
            item={item}
            conversation={null}
            escalation={null}
            mediaSupplement={
              decisionMedia.length ? (
                <ProtectedEvidence
                  controller={controller}
                  references={decisionMedia}
                  restricted={item.restricted}
                  autoPreview
                  embedded
                  title="Original decision media"
                  description={
                    appeal.preserved.length
                      ? 'Retained for the exact decision being appealed, separate from the reported version.'
                      : 'Original decision reference; a historical snapshot was not retained.'
                  }
                />
              ) : null
            }
            complaint={<AppealReview item={item} />}
          />
        </Stack>,
        <ReportComplaint key="complaint" item={item} />,
        <AppealActivity key="activity" controller={controller} item={item} />,
      ]}
    />
  );
}
