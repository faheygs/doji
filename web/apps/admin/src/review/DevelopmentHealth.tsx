import { lazy, Suspense, useRef, useState, useSyncExternalStore } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  LinearProgress,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { sentryReadProblem } from '@doji/portal-data/employee-health';
import { TableFrame } from '@doji/ui';
import { useEmployeeHealth } from '../connected/useEmployeeHealth';
import { OperationsHistory, OperationsIssues } from '../connected/OperationsTables';
import { Heading } from '../workspace/RecordPrimitives';
import { PlatformHealthOverview } from './PlatformHealthOverview';
import HealthSummaryStatus from '../connected/HealthSummaryStatus';
import { PlatformHealthDelivery } from './PlatformHealthDelivery';
import { PlatformHealthCoverage } from './PlatformHealthCoverage';
import { healthChecks, type HealthSection } from './platform-health-model';
import { PlatformDeviceProblems } from './PlatformDeviceProblems';
import type { DeviceHistoryTarget } from './device-problems';

const Evidence = lazy(() =>
  import('./PlatformHealthEvidence').then((module) => ({
    default: module.PlatformHealthEvidence,
  })),
);
const sections = [
  'Overview',
  'App issues',
  'Delivery',
  'Backend & cleanup',
  'Incidents',
  'Device reports',
  'Coverage',
] as const;
const evidenceSections = { 3: 4, 4: 5, 5: 6 } as const;
export function DevelopmentHealth({ controller }: { controller: EmployeeSessionController }) {
  const session = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const permitted =
    session.phase === 'ready' && session.operator?.capabilities.operations_read === true;
  const { snapshot, history, data, rows, assessment, refresh } = useEmployeeHealth(controller);
  const [tab, setTab] = useState<HealthSection>(0);
  const [deviceTarget, setDeviceTarget] = useState<DeviceHistoryTarget>();
  const panel = useRef<HTMLDivElement>(null);
  const loading = snapshot.isPending && snapshot.fetchStatus !== 'paused';
  const issuesCurrent = assessment.signals.some(
    (signal) => signal.name.startsWith('App errors') && signal.state !== 'unknown',
  );
  const sentryProblem = sentryReadProblem(data?.sentry, snapshot.isError, issuesCurrent);
  const checks = healthChecks(assessment, data, Date.now());
  const openSection = (section: HealthSection) => {
    setTab(section);
    // Card navigation moves focus into the detail view rather than leaving it on a removed card.
    requestAnimationFrame(() => {
      panel.current?.focus();
      panel.current?.scrollIntoView({ block: 'nearest' });
    });
  };
  if (!permitted) return <Alert severity="warning">Platform health access is unavailable.</Alert>;
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <Heading
        title="Platform health"
        description="App issues, service checks and what needs attention."
        action={
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <HealthSummaryStatus controller={controller} chip={Chip} open={() => openSection(6)} />
            <Button
              variant="outlined"
              loading={snapshot.isFetching || history.isFetching}
              onClick={refresh}
            >
              Refresh
            </Button>
          </Stack>
        }
      />
      <Box sx={{ height: 4 }}>
        {(snapshot.isFetching || history.isFetching) && (
          <LinearProgress aria-label="Updating health readings" />
        )}
      </Box>
      {snapshot.fetchStatus === 'paused' && (
        <Alert severity="warning">
          You’re offline. Current platform health cannot be verified.
        </Alert>
      )}
      {snapshot.isError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={refresh}>
              Retry
            </Button>
          }
        >
          Health readings could not be loaded. This does not mean the app is down.
        </Alert>
      )}
      <Tabs
        value={tab}
        onChange={(_, value: HealthSection) => { setDeviceTarget(undefined); setTab(value); }}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label="Platform health sections"
        sx={{ borderBottom: 1, borderColor: 'divider' }}
      >
        {sections.map((label, index) => (
          <Tab key={label} label={label} id={`health-tab-${index}`} aria-controls="health-panel" />
        ))}
      </Tabs>
      <Box
        ref={panel}
        id="health-panel"
        role="tabpanel"
        aria-labelledby={`health-tab-${tab}`}
        tabIndex={-1}
        sx={{ minWidth: 0 }}
      >
        {tab === 0 ? (
          <PlatformHealthOverview
            checks={checks}
            loading={loading}
            failed={snapshot.isError}
            paused={snapshot.fetchStatus === 'paused'}
            onOpen={openSection}
          >
            <PlatformDeviceProblems data={data?.mobile_workflows} failed={snapshot.isError}
              paused={snapshot.fetchStatus === 'paused'} onOpen={(target) => {
                setDeviceTarget(target);
                if (target) setTab(5);
                else openSection(5);
              }} />
          </PlatformHealthOverview>
        ) : tab === 1 ? (
          <Stack spacing={2}>
            <Typography color="text.secondary">
              Unresolved Sentry issues seen in the last 24 hours. Open an issue to investigate.
            </Typography>
            <OperationsIssues
              data={data?.sentry.issues ?? []}
              loading={loading}
              failed={snapshot.isError}
              available={issuesCurrent}
              problem={sentryProblem}
              retry={refresh}
            />
          </Stack>
        ) : tab === 2 ? (
          <Stack spacing={3}>
            <PlatformHealthDelivery
              checks={checks.filter(
                (check) => check.section === 2 && !check.id.startsWith('Recent'),
              )}
              loading={loading}
            />
            <OperationsHistory
              data={rows}
              loading={history.isPending && history.fetchStatus !== 'paused'}
              failed={history.isError || history.fetchStatus === 'paused'}
              retry={refresh}
            />
          </Stack>
        ) : tab === 6 ? (
          <PlatformHealthCoverage
            checks={checks}
            data={data}
            loading={loading}
            failed={snapshot.isError}
          />
        ) : (
          <Suspense fallback={<TableFrame label={sections[tab]} state="loading" footer={null} />}>
            <Evidence
              section={evidenceSections[tab]}
              deviceTarget={deviceTarget}
              data={data}
              loading={loading}
              failed={snapshot.isError}
              retry={refresh}
            />
          </Suspense>
        )}
      </Box>
    </Stack>
  );
}
