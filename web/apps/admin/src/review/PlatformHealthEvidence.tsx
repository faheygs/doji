import { Stack } from '@mui/material';
import { OperationsEvidence } from '../connected/OperationsWorkflows';
import { PlatformHealthProgress } from './PlatformHealthProgress';
import { PlatformHealthIncidents } from './PlatformHealthIncidents';
import { PlatformCompletionHealth } from './PlatformCompletionHealth';

export function PlatformHealthEvidence(props: Parameters<typeof OperationsEvidence>[0]) {
  return (
    <Stack spacing={2}>
      {props.section === 4 && !props.loading && (
        <>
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
      <OperationsEvidence {...props} />
    </Stack>
  );
}
