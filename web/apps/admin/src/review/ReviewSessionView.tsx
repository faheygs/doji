import { lazy, Suspense } from 'react';
import { Alert, Box } from '@mui/material';
import { TableFrame } from '@doji/ui/layout';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { EmployeeAccess } from '../connected/EmployeeAccess';
import { WorkspaceLoadBoundary } from '../connected/WorkspaceLoadBoundary';
import { StagingEnvironment } from '../connected/StagingEnvironment';

const Workspace = lazy(() => import('./DevelopmentWorkspace').then((module) => ({
  default: module.DevelopmentWorkspace,
})));

/** The same employee authentication gate, with no developer selector or transport. */
export function ReviewSessionView({ controller, realtimeEnabled }: {
  controller: EmployeeSessionController | null;
  realtimeEnabled: boolean;
}) {
  if (!controller) return <Alert severity="warning">Moderation is not configured for this environment. No session or API request was made.</Alert>;
  return <StagingEnvironment>
    <EmployeeAccess controller={controller}>
      <WorkspaceLoadBoundary>
        <Suspense fallback={<Box sx={{ p: 3 }}><TableFrame label="moderation workspace" state="loading" footer={null} /></Box>}>
          <Workspace controller={controller} realtimeEnabled={realtimeEnabled} environment="staging" sessionMode="employee" />
        </Suspense>
      </WorkspaceLoadBoundary>
    </EmployeeAccess>
  </StagingEnvironment>;
}
