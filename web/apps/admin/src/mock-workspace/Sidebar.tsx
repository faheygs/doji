import { WorkspaceSidebar } from '../workspace/WorkspaceSidebar';
import { useMock } from './state';
import { workspaceNavigation } from './workspaces';
export function Sidebar(props: { expanded: boolean; setExpanded(value: boolean): void }) {
  const { workspace, workspaceAllowed } = useMock();
  return (
    <WorkspaceSidebar {...props} nav={workspaceAllowed ? workspaceNavigation(workspace) : []} />
  );
}
