import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { recordQueuePath } from './work-view';
import { useMock } from './state';
import { workspaceFromPath, workspacePath, type Workspace } from './workspaces';
import { Overview } from './Overview';
import { ModerationOverview } from './ModerationOverview';
import { AdminOverview } from './AdminOverview';
import { WorkList } from './WorkList';
import { WorkDetail } from './WorkDetail';
import { Directory, EmployeeDetail } from './Employees';
import { Onboarding } from './Onboarding';
import { OnboardingList } from './OnboardingList';
import { NewEmployee } from './NewEmployee';
import { EmployeeSetup } from './EmployeeSetup';
import { Personal } from './Personal';
import { Health } from './Administration';
import { Administration } from './AccessManagement';
import { Heading } from './Patterns';

function LegacyDestination() {
  const { pathname, search } = useLocation();
  const { records } = useMock();
  if (workspaceFromPath(pathname)) return <Unavailable />;
  if (!/^\/(work|directory|onboarding|employee-setup|health|access|me)(\/|$)/.test(pathname))
    return <Unavailable />;
  let scope: Workspace = 'employee';
  if (pathname.startsWith('/work')) {
    const area =
      records.find((r) => pathname === '/work/' + r.id)?.area ??
      new URLSearchParams(search).get('area');
    scope = area === 'HR' ? 'hr' : area === 'Business' ? 'business' : 'moderation';
  }
  return <Navigate replace to={workspacePath(pathname + search, scope)} />;
}
function Unavailable() {
  return (
    <Heading
      title="Page unavailable"
      description="This page is not available in this workspace for the selected preview role. Use the app launcher to open an available destination."
    />
  );
}
function LegacyModerationWork() {
  const { id } = useParams();
  const location = useLocation();
  const { visibleRecords } = useMock();
  const record = visibleRecords.find((item) => item.id === id);
  if (id && !record) return <Unavailable />;
  return (
    <Navigate
      key={location.key}
      replace
      to={'/moderation' + (record ? recordQueuePath(record) + '/' + record.id : '/my-work')}
    />
  );
}
export function WorkspaceRoutes() {
  const { workspace, workspaceAllowed, workspaceAreas } = useMock();
  const base = '/' + workspace;
  const location = useLocation();
  if (!workspaceFromPath(location.pathname)) return <LegacyDestination />;
  if (!workspaceAllowed) return <Unavailable />;
  return (
    <Routes>
      <Route
        path={base}
        element={
          workspace === 'employee' ? (
            <Personal />
          ) : workspace === 'administration' ? (
            <AdminOverview />
          ) : workspace === 'moderation' ? (
            <ModerationOverview />
          ) : (
            <Overview />
          )
        }
      />
      {workspaceAreas.length > 0 && (
        <>
          <Route
            path={base + '/work'}
            element={workspace === 'moderation' ? <LegacyModerationWork /> : <WorkList />}
          />
          <Route
            path={base + '/work/:id'}
            element={workspace === 'moderation' ? <LegacyModerationWork /> : <WorkDetail />}
          />
          <Route path={base + '/my-work'} element={<WorkList />} />
          <Route path={base + '/my-work/:id'} element={<WorkDetail />} />
        </>
      )}
      {workspace === 'moderation' &&
        ['reports', 'removal-requests', 'submitted-dojis'].map((page) => (
          <Route key={page} path={base + '/' + page}>
            <Route index element={<WorkList />} />
            <Route path=":id" element={<WorkDetail />} />
          </Route>
        ))}
      {(workspace === 'hr' || workspace === 'employee') && (
        <>
          <Route path={base + '/directory'} element={<Directory />} />
          <Route path={base + '/directory/:username'} element={<EmployeeDetail />} />
        </>
      )}
      {workspace === 'hr' && (
        <>
          <Route path={base + '/onboarding'} element={<OnboardingList />} />
          <Route path={base + '/onboarding/new'} element={<NewEmployee />} />
          <Route path={base + '/onboarding/:username'} element={<Onboarding />} />
          <Route path={base + '/employee-setup/:username'} element={<EmployeeSetup />} />
        </>
      )}
      {workspace === 'employee' && (
        <>
          <Route path={base + '/profile'} element={<Personal />} />
          <Route path={base + '/security'} element={<Personal />} />
          <Route path={base + '/settings'} element={<Personal />} />
        </>
      )}
      {workspace === 'administration' && (
        <>
          <Route path={base + '/health'} element={<Health />} />
          <Route path={base + '/access'} element={<Administration />} />
        </>
      )}
      <Route path="*" element={<Unavailable />} />
    </Routes>
  );
}
