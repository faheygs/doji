import { useEffect, useState, useSyncExternalStore } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { Alert } from '@mui/material';
import { DojiWorkspaceTheme } from '@doji/ui/workspace-theme';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { DevelopmentWorkspaceFrame } from './DevelopmentWorkspaceFrame';
import { PageEntrance } from '../workspace/PageEntrance';
import {
  attachEmployeeRealtime,
  type EmployeeConnection,
} from '../connected/employee-realtime';
import { DevelopmentReport } from './DevelopmentReport';
import { DevelopmentReports } from './DevelopmentReports';
import { DevelopmentSafetyQueue } from './DevelopmentSafetyQueue';
import { DevelopmentOverview } from './DevelopmentOverview';
import { workspaceFromPath, workspaces } from '../workspace/navigation';
import { Heading } from '../workspace/RecordPrimitives';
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
  return (
    <DojiWorkspaceTheme mode={mode} expressive>
      <DevelopmentWorkspaceFrame workspace={workspace} overview={overview} connection={connection}
        environment={props.environment ?? 'development'} name={state.operator?.display_name ?? 'Employee'}
        signOut={() => void controller.signOut()} {...(accountAction ? { accountAction } : {})}>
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
      </DevelopmentWorkspaceFrame>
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
