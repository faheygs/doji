import { Stack } from '@mui/material';
import { OperationsWorkflows } from '../connected/OperationsWorkflows';
import { OperationsMobile } from '../connected/OperationsMobile';
import { OperationsIncidents } from '../connected/OperationsIncidents';
import type { EmployeeHealth } from '@doji/portal-data/employee-health';
import type { DeviceHistoryTarget } from './device-problems';
import { PlatformHealthProgress } from './PlatformHealthProgress';
import { PlatformHealthIncidents } from './PlatformHealthIncidents';
import { PlatformCompletionHealth } from './PlatformCompletionHealth';
import { PlatformServerHealth } from './PlatformServerHealth';
import { PlatformGatewayHealth } from './PlatformGatewayHealth';
import { RequestInvestigation } from './RequestInvestigation';

export function PlatformHealthEvidence(props: {
  section: 4 | 5 | 6;
  data: EmployeeHealth | undefined;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  deviceTarget: DeviceHistoryTarget | undefined;
}) {
  return (
    <Stack spacing={2}>
      {props.section === 4 && !props.loading && (
        <>
          <PlatformServerHealth data={props.data?.server_health} failed={props.failed} />
          <PlatformGatewayHealth data={props.data?.gateway_health} failed={props.failed} />
          <RequestInvestigation data={props.data?.request_investigation} failed={props.failed} />
          <PlatformHealthProgress data={props.data} failed={props.failed} />
          <PlatformCompletionHealth
            data={props.data?.completion}
            history={props.data?.completion_investigation}
            failed={props.failed}
          />
        </>
      )}
      {props.section === 5 && !props.loading && (
        <PlatformHealthIncidents data={props.data?.progress.details} failed={props.failed} />
      )}
      {props.section === 6 ? <OperationsMobile {...props} data={props.data?.mobile_workflows} />
        : props.section === 5 ? <OperationsIncidents {...props} data={props.data?.monitor_history} />
        : <OperationsWorkflows {...props} data={props.data?.workflows} />}
    </Stack>
  );
}
