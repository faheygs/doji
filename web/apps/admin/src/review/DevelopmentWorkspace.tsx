import { useEffect, useState, useSyncExternalStore } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { AppBar, Alert, Box, Divider, Toolbar, Typography } from '@mui/material';
import { DojiWorkspaceTheme } from '@doji/ui/workspace-theme';
import { BrandLockup } from '@doji/ui';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { WorkspaceSidebar } from '../workspace/WorkspaceSidebar';
import { PageEntrance } from '../workspace/PageEntrance';
import {
  attachEmployeeRealtime,
  type EmployeeConnection,
} from '../connected/employee-realtime';
import { DevelopmentReport } from './DevelopmentReport';
import { DevelopmentReports } from './DevelopmentReports';
import { DevelopmentSafetyQueue } from './DevelopmentSafetyQueue';
import { DevelopmentApps } from './DevelopmentApps';
import { DevelopmentOverview } from './DevelopmentOverview';
import { workspaceFromPath, workspaceNavigation, workspaces } from '../workspace/navigation';
import { Heading } from '../workspace/RecordPrimitives';
import { DevelopmentAccountMenu } from './DevelopmentAccountMenu';
import { DevelopmentAdministration } from './DevelopmentAdministration';
import { DevelopmentDirectory, DevelopmentEmployeeDetail } from './DevelopmentPeople';
import { DevelopmentPersonal } from './DevelopmentPersonal';
import { DevelopmentHiring } from './DevelopmentHiring';
import { DevelopmentDomainOverview } from './DevelopmentDomainOverview';
import { DevelopmentWorkQueue, DevelopmentHrWork } from './DevelopmentWorkQueue';
import { DevelopmentWorkRecord } from './DevelopmentWorkRecord';
import { DevelopmentModerationWork } from './DevelopmentModerationWork';
import { DevelopmentIdeaQueue } from './DevelopmentIdeaQueue';
import { DevelopmentAppeal } from './DevelopmentAppeal';
type Props = {
  controller: EmployeeSessionController;
  realtimeEnabled: boolean;
  accountAction?: { label: string; onClick(): void };
  environment?: 'development' | 'staging';
};
export function DevelopmentWorkspace(props: Props) {
  return (
    <HashRouter>
      <ModerationWorkspace {...props} />
    </HashRouter>
  );
}
function ModerationWorkspace(props: Props) {
  const { controller, accountAction } = props;
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [expanded, setExpanded] = useState(true);
  const [mode, setMode] = useState<'light' | 'dark'>('dark');
  const [connection, setConnection] = useState<EmployeeConnection>('connecting');
  const location = useLocation();
  const workspace = workspaceFromPath(location.pathname) ?? 'moderation';
  const overview = location.pathname === '/moderation';
  useEffect(
    () => attachEmployeeRealtime(controller, props.realtimeEnabled, setConnection),
    [controller, state.session, props.realtimeEnabled],
  );
  useEffect(() => {
    document.title = workspaces[workspace].name + ' · Doji' + (props.environment === 'staging' ? ' Staging' : ' Dev');
  }, [workspace, props.environment]);
  const nav = workspaceNavigation(workspace);
  return (
    <DojiWorkspaceTheme mode={mode} expressive>
      <Box
        sx={{ '&& .doji-sidebar .MuiDrawer-paper': { top: 108, height: 'calc(100dvh - 108px)' } }}
      >
        <WorkspaceSidebar expanded={expanded} setExpanded={setExpanded} nav={nav} />
        <AppBar
          position="fixed"
          color="inherit"
          elevation={0}
          className="doji-workspace-header"
          sx={{
            left: 0,
            top: 32,
            width: '100%',
            zIndex: (theme) => theme.zIndex.drawer + 1,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Toolbar sx={{ minHeight: '76px !important', gap: 2 }}>
            <BrandLockup label="Doji" />
            <Divider orientation="vertical" flexItem sx={{ my: 2.5 }} />
            <Typography sx={{ flex: 1, fontWeight: 650 }}>
              {workspaces[workspace].name}{' '}
              <Typography component="span" variant="caption" color="warning.main">
                {props.environment === 'staging' ? 'STAGING' : 'DEV · STAGING'}
              </Typography>
            </Typography>
            <Typography variant="caption" role="status">
              Live updates: {connection}
            </Typography>
            <DevelopmentApps />
            <DevelopmentAccountMenu
              name={state.operator?.display_name ?? 'Employee'}
              signOut={() => void controller.signOut()}
              {...(accountAction ? { accountAction } : {})}
            />
          </Toolbar>
        </AppBar>
        <Box
          component="main"
          className="doji-workspace-main"
          sx={{
            ml: expanded ? '256px' : '76px',
            pt: overview ? '88px' : '104px',
            px: { xs: 2, lg: 4 },
            pb: overview ? 2 : 5,
            minHeight: 'calc(100dvh - 32px)',
            '&:has([data-table-page])': {
              height: 'calc(100dvh - 32px)',
              minHeight: 0,
              pb: 2,
              display: 'flex',
              flexDirection: 'column',
              '& > .doji-page-enter': { flex: 1, minHeight: 0 },
              '& [data-table-page]': {
                height: '100%',
                minHeight: 0,
                '& > :first-child': { minHeight: 72, flexShrink: 0 },
              },
            },
          }}
        >
          <PageEntrance>
            <Routes>
              <Route path="/" element={<Navigate to="/moderation" replace />} />
              <Route path="/moderation" element={<DevelopmentOverview controller={controller} />} />
              <Route
                path="/moderation/submitted-dojis"
                element={<DevelopmentIdeaQueue controller={controller} />}
              />
              <Route
                path="/moderation/submitted-dojis/:id"
                element={
                  <DevelopmentModerationWork
                    controller={controller}
                    kind="suggestion"
                  />
                }
              />
              <Route
                path="/moderation/removal-requests"
                element={<DevelopmentSafetyQueue key="removals" controller={controller} removals />}
              />
              <Route
                path="/moderation/removal-requests/:kind/:id"
                element={<DevelopmentModerationWork controller={controller} />}
              />
              <Route
                path="/moderation/my-work/appeal/:id"
                element={<AppealRoute controller={controller} />}
              />
              <Route
                path="/moderation/my-work/:kind/:id"
                element={<DevelopmentModerationWork controller={controller} />}
              />
              <Route
                path="/administration/*"
                element={<DevelopmentAdministration controller={controller} />}
              />
              <Route
                path="/business"
                element={<DevelopmentDomainOverview controller={controller} area="business" />}
              />
              <Route
                path="/business/my-work"
                element={
                  <DevelopmentReports
                    key="business-mine"
                    controller={controller}
                    mine
                    workspace="business"
                  />
                }
              />
              <Route
                path="/business/work"
                element={
                  <DevelopmentWorkQueue
                    key="business"
                    controller={controller}
                    area="businesses"
                    title="All records"
                  />
                }
              />
              <Route
                path="/business/:area/:kind/:id"
                element={<DevelopmentWorkRecord controller={controller} />}
              />
              <Route
                path="/hr"
                element={<DevelopmentDomainOverview controller={controller} area="hr" />}
              />
              <Route path="/hr/my-work" element={<DevelopmentHrWork mine />} />
              <Route path="/hr/work" element={<DevelopmentHrWork mine={false} />} />
              <Route path="/hr/onboarding/*" element={<DevelopmentHiring />} />
              <Route path="/hr/employee-setup/:id" element={<DevelopmentHiring />} />
              {['hr', 'employee'].map((area) => (
                <Route
                  key={area}
                  path={'/' + area + '/directory'}
                  element={<DevelopmentDirectory controller={controller} />}
                />
              ))}
              {['hr', 'employee'].map((area) => (
                <Route
                  key={area}
                  path={'/' + area + '/directory/:id'}
                  element={<DevelopmentEmployeeDetail controller={controller} />}
                />
              ))}
              <Route
                path="/employee/*"
                element={
                  <DevelopmentPersonal controller={controller} mode={mode} setMode={setMode} />
                }
              />
              <Route
                path="/moderation/my-work"
                element={<DevelopmentReports key="mine" controller={controller} mine />}
              />
              <Route
                path="/moderation/reports/appeal/:id"
                element={
                  <DevelopmentModerationWork
                    controller={controller}
                    kind="appeal"
                  />
                }
              />
              <Route
                path="/moderation/reports"
                element={<DevelopmentSafetyQueue key="reports" controller={controller} />}
              />
              <Route
                path="/moderation/:area/:id"
                element={<ReportRoute key={location.pathname} {...props} />}
              />
              <Route
                path="*"
                element={
                  <Heading
                    title="Page unavailable"
                    description="Choose a destination from the navigation."
                  />
                }
              />
            </Routes>
          </PageEntrance>
        </Box>
      </Box>
    </DojiWorkspaceTheme>
  );
}
function AppealRoute({ controller }: Pick<Props, 'controller'>) {
  const { id = '' } = useParams();
  const location = useLocation();
  if (!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
    return <Alert severity="error">Appeal unavailable.</Alert>;
  return (
    <DevelopmentAppeal
      controller={controller}
      id={id}
      back={'/moderation/my-work' + location.search}
    />
  );
}
function ReportRoute({ controller }: Props) {
  const { id = '', area } = useParams();
  const location = useLocation();
  const appeal = new URLSearchParams(location.search).get('appeal');
  const returnParams = new URLSearchParams(location.search);
  returnParams.delete('appeal');
  const back =
    appeal && /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(appeal)
      ? '/moderation/reports/appeal/' + appeal + (returnParams.size ? '?' + returnParams : '')
      : '/moderation/' + area + location.search;
  if (
    !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id) ||
    !['my-work', 'reports'].includes(area ?? '')
  )
    return <Alert severity="error">Report unavailable.</Alert>;
  return <DevelopmentReport controller={controller} id={id} back={back} />;
}
