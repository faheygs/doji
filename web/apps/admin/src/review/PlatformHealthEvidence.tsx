import { Stack } from '@mui/material';
import { OperationsEvidence } from '../connected/OperationsWorkflows';
import { PlatformHealthProgress } from './PlatformHealthProgress';

export function PlatformHealthEvidence(props: Parameters<typeof OperationsEvidence>[0]) {
  return (
    <Stack spacing={2}>
      {props.section === 4 && !props.loading && (
        <PlatformHealthProgress data={props.data} failed={props.failed} />
      )}
      <OperationsEvidence {...props} />
    </Stack>
  );
}
