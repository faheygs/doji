import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DojiTheme } from '@doji/ui/theme';
import { createEmployeeSession } from '@doji/portal-data/employee';
import { ReviewSessionView } from '../src/review/ReviewSessionView';
import { employeeStagingOrigin } from '../../../../infra/portal-identity/employee-contracts.mts';
import { localStagingFetch, localEmployeeStagingFlags } from './transport';
import { isRemovalReplyDocument } from './removal-reply-entry';

if (!import.meta.env.DEV || import.meta.env.MODE !== 'staging-local')
  throw Error('This entry is for local staging development only.');
if (isRemovalReplyDocument(location.pathname)) {
  // The requester uses receipt authority, never an employee session or its cookies.
  void import('./removal-reply-main');
} else {
  const controller = createEmployeeSession(localEmployeeStagingFlags, {
    origin: employeeStagingOrigin,
    upstream: localStagingFetch(location.origin),
  });
  const root = document.getElementById('root');
  if (!root) throw Error('Missing application root');
  createRoot(root).render(
    <StrictMode>
      <DojiTheme mode="dark" desktopWorkspace>
        <ReviewSessionView
          controller={controller}
          realtimeEnabled={localEmployeeStagingFlags.staffWorkflowEnabled}
        />
      </DojiTheme>
    </StrictMode>,
  );
}
