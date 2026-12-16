import { useEffect, useMemo, useState } from 'react';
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
} from '@mui/material';
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';
import { invalidatePortalAreas, portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Person } from '../workspace/RecordPrimitives';
import {
  moderationAssignmentClient,
  pendingAssignment,
  type AssignmentIntent,
  type AssignmentKind,
  type ReviewerChoice,
} from './moderation-assignment-client';

export function ModerationAssignment({
  controller,
  kind,
  id,
  disabled,
  onBusy,
}: {
  controller: EmployeeSessionController;
  kind: AssignmentKind;
  id: string;
  disabled: boolean;
  onBusy(value: boolean): void;
}) {
  const state = controller.getSnapshot(),
    session = state.session!;
  const client = useMemo(() => moderationAssignmentClient(controller), [controller]);
  const pending = pendingAssignment(controller),
    own = pending?.p_kind === kind && pending.p_id === id ? pending : undefined;
  const [selected, setSelected] = useState<ReviewerChoice | null>(null);
  const [draft, setDraft] = useState<AssignmentIntent | null>(null);
  const [reason, setReason] = useState(''),
    [error, setError] = useState(false),
    [message, setMessage] = useState(''),
    [blocked, setBlocked] = useState(false),
    [busy, setBusy] = useState(false);
  const query = useInfiniteQuery({
    queryKey: portalKey(session, 'work', { assignmentV2: kind, id }),
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) => client.read(kind, id, pageParam, signal),
    getNextPageParam: (page) => page.next ?? undefined,
  });
  const first = query.data?.pages[0];
  const options = [
    ...new Map(
      (query.data?.pages.flatMap((page) => page.items) ?? []).map((item) => [item.id, item]),
    ).values(),
  ];
  const current = first?.assigned_to ? { id: first.assigned_to, label: first.owner_label } : null;
  if (current && !options.some((item) => item.id === current.id)) options.unshift(current);
  const me = options.find((item) => item.id === state.operator?.user_id);
  const allowed =
    !!first?.can_assign && !query.isError && !disabled && !pending && !busy && !blocked;
  const stale =
    !!draft &&
    (first?.revision !== draft.p_revision || first.source_version !== draft.p_source_version);
  const changed = !!selected && selected.id !== current?.id;
  useEffect(() => {
    onBusy(busy || !!pending || !!draft || blocked || changed);
  }, [busy, pending, draft, blocked, changed, onBusy]);
  async function submit(intent: AssignmentIntent) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await client.submit(intent);
      if (controller.getSnapshot().session !== session) return;
      setDraft(null);
      setSelected(null);
      setReason('');
      await invalidatePortalAreas(state.cache!, session, ['work', 'safety', 'audit']).catch(
        () => {},
      );
      if (controller.getSnapshot().session === session) setMessage('Assignment saved.');
    } catch {
      if (controller.getSnapshot().session === session) {
        setBlocked(!pendingAssignment(controller));
        setMessage(
          pendingAssignment(controller)
            ? 'Assignment unconfirmed. Retry the same assignment.'
            : 'Assignment was not accepted. Refresh before trying again.',
        );
      }
    } finally {
      if (controller.getSnapshot().session === session) setBusy(false);
    }
  }
  function save() {
    if (!allowed || !first) return;
    if (
      !selected ||
      selected.id === current?.id ||
      !options.some((item) => item.id === selected.id)
    ) {
      setError(true);
      return;
    }
    const intent = {
      p_kind: kind,
      p_id: id,
      p_revision: first.revision,
      p_source_version: first.source_version,
      p_target: selected.id,
      p_request_id: crypto.randomUUID(),
      p_reason: '',
    };
    if (current) {
      setDraft(intent);
      setReason('');
    } else void submit(intent);
  }
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
        <Autocomplete
          size="small"
          sx={{ flex: 1, minWidth: 0 }}
          options={options}
          value={selected ?? current}
          loading={query.isPending}
          disabled={!allowed}
          disableClearable={!!current}
          getOptionLabel={(option) => option.label}
          getOptionKey={(option) => option.id}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          onChange={(_, value) => {
            setSelected(value);
            setError(false);
            setMessage('');
          }}
          renderOption={(props, value) => {
            const { key, ...rest } = props;
            return (
              <li key={key} {...rest}>
                <Person name={value.label} />
              </li>
            );
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Owner"
              placeholder={query.isPending ? 'Loading owner…' : 'Unassigned'}
              error={error}
              helperText={
                error
                  ? current
                    ? 'Select a different eligible assignee before saving.'
                    : 'Select an assignee before assigning.'
                  : undefined
              }
            />
          )}
        />
        <Tooltip title="Assign to me">
          <span>
            <IconButton
              aria-label="Assign to me"
              disabled={!allowed || !me || me.id === current?.id}
              onClick={() => {
                if (me) setSelected(me);
                setError(false);
                setMessage('');
              }}
            >
              <PersonAddAlt1Outlined />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      {query.isError && (
        <Alert
          severity="error"
          action={<Button onClick={() => void query.refetch()}>Retry</Button>}
        >
          Reviewers unavailable.
        </Alert>
      )}
      {query.hasNextPage && (
        <Button
          variant="outlined"
          disabled={query.isFetchingNextPage || !!pending}
          onClick={() => void query.fetchNextPage()}
        >
          More reviewers
        </Button>
      )}
      {first?.can_assign && (
        <Button
          variant="contained"
          loading={busy}
          disabled={!allowed || (!!current && (!selected || selected.id === current.id))}
          onClick={save}
        >
          {current ? 'Reassign' : 'Assign'}
        </Button>
      )}
      {message && (
        <Alert
          severity={pending ? 'warning' : message === 'Assignment saved.' ? 'success' : 'error'}
        >
          {message}
        </Alert>
      )}
      {pending && (
        <Alert severity="warning">
          {own
            ? 'Resolve this assignment before taking another action.'
            : 'An assignment on another record is unconfirmed. Return to that record to retry it.'}
        </Alert>
      )}
      {own && (
        <Button variant="contained" disabled={busy || disabled} onClick={() => void submit(own)}>
          Retry same assignment
        </Button>
      )}
      {blocked && (
        <Button
          variant="outlined"
          disabled={query.isFetching}
          onClick={async () => {
            const result = await query.refetch();
            if (!result.isError && controller.getSnapshot().session === session) {
              setBlocked(false);
              setDraft(null);
              setSelected(null);
              setMessage('');
              await invalidatePortalAreas(state.cache!, session, ['work', 'safety']).catch(
                () => {},
              );
            }
          }}
        >
          Refresh assignment
        </Button>
      )}
      <Dialog
        open={!!draft && !own && !blocked}
        fullWidth
        maxWidth="sm"
        onClose={() => {
          if (!busy) setDraft(null);
        }}
        aria-labelledby="reassign-title"
      >
        <DialogTitle id="reassign-title">Reassign to {selected?.label}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {stale && (
              <Alert severity="warning">
                The record changed. Cancel and choose the assignee again.
              </Alert>
            )}
            <TextField
              label="Reassignment reason"
              required
              fullWidth
              multiline
              minRows={3}
              value={reason}
              disabled={busy}
              onChange={(event) => setReason(event.target.value)}
              helperText="10–1,000 characters. Recorded in activity."
              slotProps={{ htmlInput: { maxLength: 1000 } }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" disabled={busy} onClick={() => setDraft(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            loading={busy}
            disabled={
              stale || query.isError || reason.trim().length < 10 || reason.trim().length > 1000
            }
            onClick={() => {
              if (draft) void submit({ ...draft, p_reason: reason.trim() });
            }}
          >
            Reassign
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
