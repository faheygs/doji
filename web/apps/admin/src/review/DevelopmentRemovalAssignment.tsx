import { useMemo, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';
import { portalKey } from '@doji/portal-data';
import type { EmployeeOperator, EmployeeSessionController } from '@doji/portal-data/employee';
import type { SafetyRecord } from '@doji/portal-data/safety-record';
import type { useSafetyCommand } from '../connected/useSafetyCommand';
import { Person } from '../workspace/RecordPrimitives';
import { readRemovalAssignment } from './removal-assignment-client';

type Reviewer = { id: string; label: string };
export function DevelopmentRemovalAssignment({
  controller,
  item,
  actor,
  command,
  disabled,
}: {
  controller: EmployeeSessionController;
  item: SafetyRecord;
  actor: EmployeeOperator;
  command: ReturnType<typeof useSafetyCommand>;
  disabled: boolean;
}) {
  const session = controller.getSnapshot().session!;
  const [selection, setSelection] = useState<{ target: Reviewer; revision: number } | null>(null);
  const [error, setError] = useState(false),
    [open, setOpen] = useState(false),
    [reason, setReason] = useState('');
  const query = useInfiniteQuery({
    queryKey: portalKey(session, 'safety', { removalAssignment: item.id }),
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      readRemovalAssignment(controller, item.id, pageParam, signal),
    getNextPageParam: (page) => page.next ?? undefined,
    refetchOnMount: 'always',
  });
  const first = query.data?.pages[0];
  const allowed =
    !!first?.canAssign && first.revision === item.revision && !query.isError && !disabled;
  const current = useMemo(
    () =>
      item.assignedTo
        ? {
            id: item.assignedTo,
            label:
              item.ownerName ||
              (item.assignedTo === actor.user_id ? actor.display_name : 'Current reviewer'),
          }
        : null,
    [item.assignedTo, item.ownerName, actor.user_id, actor.display_name],
  );
  const options = useMemo(() => {
    const rows = [
      ...new Map(
        (query.data?.pages.flatMap((page) => page.items) ?? []).map((row) => [row.id, row]),
      ).values(),
    ];
    if (current && !rows.some((row) => row.id === current.id)) rows.unshift(current);
    return rows;
  }, [query.data, current]);
  const me = options.find((row) => row.id === actor.user_id);
  const stale = selection !== null && selection.revision !== item.revision;
  const choose = (target: Reviewer | null) => {
    if (allowed && !command.uncertain) command.refreshed(item);
    setSelection(target && target.id !== current?.id ? { target, revision: item.revision } : null);
    setError(false);
    setReason('');
  };
  async function save() {
    if (!selection || !allowed || stale) return;
    const ok = await command.submit(item, {
      action: 'assign',
      target: selection.target.id,
      note: item.assignedTo ? reason.trim() : 'Assigned for removal request review.',
    });
    if (ok) {
      setOpen(false);
      setSelection(null);
      setReason('');
    }
  }
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
        <Autocomplete<Reviewer, false, boolean, false>
          fullWidth
          size="small"
          options={options}
          value={selection?.target ?? current}
          disableClearable={!!current}
          disabled={!allowed}
          loading={query.isPending}
          getOptionLabel={(row) => row.label}
          getOptionKey={(row) => row.id}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          noOptionsText="No eligible reviewers"
          onChange={(_event, target) => choose(target)}
          renderOption={(props, row) => {
            const { key, ...rest } = props;
            return (
              <li key={key} {...rest}>
                <Person name={row.label} />
              </li>
            );
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Owner"
              placeholder="Unassigned"
              error={error}
              helperText={
                error
                  ? 'Select an assignee before assigning.'
                  : selection
                    ? 'Owner change not saved.'
                    : undefined
              }
            />
          )}
        />
        <Tooltip title="Assign to me">
          <span>
            <IconButton
              aria-label="Assign to me"
              disabled={!allowed || !me}
              onClick={() => me && choose(me)}
            >
              <PersonAddAlt1Outlined />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      {query.isError && (
        <Alert
          severity="error"
          action={
            <Button variant="outlined" onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        >
          Could not load eligible reviewers.
        </Alert>
      )}
      {query.hasNextPage && (
        <Button
          variant="outlined"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          More reviewers
        </Button>
      )}
      {stale && (
        <Alert severity="warning">
          The record changed. Select the reviewer again before saving.
        </Alert>
      )}
      {(!item.assignedTo || selection) && (
        <Button
          variant="contained"
          disabled={!allowed || stale}
          loading={command.busy}
          onClick={() => {
            if (!selection) {
              setError(true);
              return;
            }
            if (item.assignedTo) setOpen(true);
            else void save();
          }}
        >
          {item.assignedTo ? 'Save owner' : 'Assign'}
        </Button>
      )}
      <Dialog
        open={open}
        fullWidth
        maxWidth="sm"
        aria-labelledby="removal-reassign-title"
        onClose={() => {
          if (!command.busy && !command.uncertain) setOpen(false);
        }}
      >
        <DialogTitle id="removal-reassign-title">Reassign request</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography>
              Reassign to {selection?.target.label}. The conversation and deadline stay unchanged.
            </Typography>
            <TextField
              label="Reassignment reason"
              required
              multiline
              minRows={3}
              value={reason}
              disabled={disabled || stale}
              onChange={(event) => setReason(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              helperText="10–2,000 characters. Recorded in internal activity."
            />
            {stale && (
              <Alert severity="warning">
                The record changed. Cancel and review the current owner.
              </Alert>
            )}
            {command.message && <Alert severity="warning">{command.message}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            disabled={command.busy || command.uncertain}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            loading={command.busy}
            disabled={
              command.busy ||
              command.blocked ||
              (!command.uncertain && (!allowed || stale || [...reason.trim()].length < 10))
            }
            onClick={() => {
              if (command.uncertain && selection)
                void command
                  .submit(item, {
                    action: 'assign',
                    target: selection.target.id,
                    note: reason.trim(),
                  })
                  .then((ok) => {
                    if (ok) {
                      setOpen(false);
                      setSelection(null);
                    }
                  });
              else void save();
            }}
          >
            {command.uncertain ? 'Retry identical assignment' : 'Reassign'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
