import { useState } from 'react';
import { createEmployeeSession } from '@doji/portal-data/employee';
import { employeeStagingOrigin } from '../../../../../infra/portal-identity/employee-contracts.mts';
import { ReviewSessionView } from './ReviewSessionView';

type Config = Parameters<typeof createEmployeeSession>[0] & { staffWorkflowRealtimeEnabled?: boolean };
export function AuthenticatedReview({ config }: { config: Config | undefined }) {
  const [controller] = useState(() => config?.independentEmployeeIdentity &&
    config.moderationWorkflowEnabled === true && location.origin === employeeStagingOrigin
    ? createEmployeeSession(config) : null);
  return <ReviewSessionView controller={controller} realtimeEnabled={
    config?.staffWorkflowEnabled === true && config.staffWorkflowRealtimeEnabled !== false
  } />;
}
