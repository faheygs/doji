import { Alert, Button, Stack } from '@mui/material';
import type { useModerationCommand } from './useModerationCommand';

export function DecisionRecoveryNotice({
  command,
  refresh,
}: {
  command: ReturnType<typeof useModerationCommand>;
  refresh(): Promise<unknown>;
}) {
  if (!command.message) return null;
  return (
    <Stack spacing={1}>
      <Alert severity={command.uncertain || command.blocked ? 'warning' : 'info'}>
        {command.message}
      </Alert>
      {command.uncertain && (
        <Button variant="outlined" disabled={command.busy} onClick={() => void command.submit()}>
          Retry same action
        </Button>
      )}
      {command.blocked && (
        <Button
          variant="outlined"
          disabled={command.busy}
          onClick={() =>
            void refresh()
              .then(() => command.refreshed())
              .catch(() => {})
          }
        >
          Refresh record
        </Button>
      )}
    </Stack>
  );
}
