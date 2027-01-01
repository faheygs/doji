import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react';
import { Alert, Box, Button, CircularProgress, Stack } from '@mui/material';
import { QueryClientProvider } from '@tanstack/react-query';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { attachEmployeeReconciliation } from '../src/connected/employee-reconciliation';
import { WorkspaceLoadBoundary } from '../src/connected/WorkspaceLoadBoundary';
import {
  ReportConversationContext,
} from '../src/connected/ReportConversationExtension';
import { ReportConversationPanel } from '../src/review/ReportConversationPanel';

const Workspace = lazy(() =>
  import('../src/review/DevelopmentWorkspace').then((m) => ({ default: m.DevelopmentWorkspace })),
);

export function ActiveDevelopmentWorkspace({
  controller,
  choose,
}: {
  controller: EmployeeSessionController;
  choose(): void;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  useEffect(() => {
    void controller.restore();
    return attachEmployeeReconciliation(controller);
  }, [controller]);
  if (state.phase !== 'ready' || !state.cache)
    return (
      <Box sx={{ p: 3 }}>
        {state.busy || state.phase === 'restoring' ? (
          <CircularProgress aria-label="Loading staging persona" />
        ) : (
          <Stack spacing={2}>
            <Alert severity="warning">{state.message || 'Your local session ended.'}</Alert>
            <Button onClick={choose}>Impersonate user</Button>
          </Stack>
        )}
      </Box>
    );
  return (
    <QueryClientProvider client={state.cache}>
      <WorkspaceLoadBoundary>
        <Suspense fallback={<CircularProgress aria-label="Loading workspace" />}>
          <ReportConversationContext.Provider value={ReportConversationPanel}>
            <Workspace
              controller={controller}
              realtimeEnabled
              sessionMode="persona"
              accountAction={{ label: 'Impersonate user', onClick: choose }}
            />
          </ReportConversationContext.Provider>
        </Suspense>
      </WorkspaceLoadBoundary>
    </QueryClientProvider>
  );
}
