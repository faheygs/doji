import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  Alert,
  Autocomplete,
  Avatar,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  IconButton,
  Stack,
  TextField,
  Typography,
  Tooltip,
} from '@mui/material';
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';
import { invalidatePortalAreas, portalKey } from '@doji/portal-data';
import type { ReportConversationProps } from '../connected/ReportConversationExtension';
import { Person } from '../workspace/RecordPrimitives';
import { pendingReportRequest, reportConversationClient } from './report-conversation-client';
import type { Assignment, Reviewer } from './report-assignment-contract';

export function ReportAssignment({
  controller,
  item,
  render,
  blocked = false,
}: Omit<ReportConversationProps, 'children'> & {
  blocked?: boolean;
  render?: (view: { control: ReactNode; trigger: ReactNode }) => ReactNode;
}) {
  const state = controller.getSnapshot(),
    session = state.session!;
  const client = useMemo(() => reportConversationClient(controller), [controller]);
  const pending = pendingReportRequest(controller);
  const own =
    pending?.kind === 'assignment' && pending.reportId === item.report.id ? pending : undefined;
  const [selection, setSelection] = useState<Reviewer | null>(null);
  const [selectionError, setSelectionError] = useState(false);
  const ownerInput = useRef<HTMLInputElement>(null);
  const [intent, setIntent] = useState<Assignment | undefined>(own?.assignment);
  const [reason, setReason] = useState(own?.question ?? '');
  const [open, setOpen] = useState(!!own),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const [messageSeverity, setMessageSeverity] = useState<'success' | 'warning' | 'error'>(
    'success',
  );
  const query = useInfiniteQuery({
    queryKey: portalKey(session, 'safety', { reportAssignment: item.report.id }),
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) => client.assignment(item.report.id, signal, pageParam),
    getNextPageParam: (page) => (page.hasMore ? page.items.at(-1)?.id : undefined),
    refetchOnMount: 'always',
  });
  const first = query.data?.pages[0];
  // Background reads do not revoke the last verified grant. The atomic command
  // still checks permission and the captured owner/version before assigning.
  const allowed = !!first?.canAssign && !query.isError && !blocked && !pending && !busy;
  const ownerLabel =
    item.report.assignedTo === state.operator?.user_id
      ? state.operator.display_name
      : item.report.owner?.label;
  const currentOwner = item.report.assignedTo
    ? { id: item.report.assignedTo, label: ownerLabel ?? 'Current reviewer' }
    : null;
  const options = [
    ...new Map(
      (query.data?.pages.flatMap((page) => page.items) ?? []).map((row) => [row.id, row]),
    ).values(),
  ];
  if (currentOwner && !options.some((row) => row.id === currentOwner.id))
    options.unshift(currentOwner);
  const selectedOwner = selection ?? currentOwner;
  const me = query.data?.pages
    .flatMap((page) => page.items)
    .find((row) => row.id === state.operator?.user_id);
  const reassignment = (own?.assignment ?? intent)?.expectedOwner != null;
  function choose(target: Reviewer) {
    if (!first || !allowed) return;
    if (target.id === currentOwner?.id) {
      resetSelection();
      return;
    }
    setSelection(target);
    const next = {
      target: target.id,
      expectedOwner: first.owner,
      expectedUpdatedAt: first.updatedAt,
    };
    setIntent(next);
    setReason('');
    setMessage('');
    setSelectionError(false);
    return next;
  }
  function resetSelection() {
    setSelection(null);
    setIntent(undefined);
    setSelectionError(false);
    setReason('');
    setMessage('');
  }
  function saveSelection() {
    if (own) {
      setOpen(true);
      return;
    }
    if (!allowed) return;
    if (!intent || !selection) {
      setSelectionError(true);
      ownerInput.current?.focus();
      return;
    }
    if (intent.expectedOwner != null) setOpen(true);
    else void submit();
  }
  async function submit() {
    const assignment = own?.assignment ?? intent;
    if (busy || !assignment || (!own && !allowed)) return;
    const isReassignment = assignment.expectedOwner != null;
    setBusy(true);
    setMessage('');
    try {
      await client.request(
        item.report.id,
        own?.question ?? (isReassignment ? reason.trim() : 'Assigned for report review.'),
        null,
        'assignment',
        assignment,
      );
      if (controller.getSnapshot().session !== session) return;
      setOpen(false);
      // Keep the selected owner visible until the authorized read catches up.
      await invalidatePortalAreas(state.cache!, session, ['work', 'safety', 'audit']).catch(
        () => {},
      );
      if (controller.getSnapshot().session !== session) return;
      setSelection(null);
      setIntent(undefined);
      setReason('');
      setMessageSeverity('success');
      setMessage(isReassignment ? 'Report reassigned.' : 'Report assigned.');
    } catch {
      if (controller.getSnapshot().session === session) {
        setMessageSeverity(pendingReportRequest(controller) ? 'warning' : 'error');
        setMessage(
          pendingReportRequest(controller)
            ? 'Assignment unconfirmed. Retry the same assignment.'
            : 'Assignment was not accepted. Refresh before trying again.',
        );
      }
    } finally {
      if (controller.getSnapshot().session === session) setBusy(false);
    }
  }
  const control = (
    <Stack spacing={2}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
        <Autocomplete<Reviewer, false, boolean, false>
          sx={{ flex: 1, minWidth: 0 }}
          size="small"
          options={options}
          value={selectedOwner}
          disableClearable={!!currentOwner}
          disabled={!allowed}
          loading={query.isPending}
          getOptionLabel={(row) => row.label}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          noOptionsText="No eligible reviewers"
          getOptionDisabled={(row) => row.id === currentOwner?.id}
          renderOption={(props, row) => {
            const { key, ...rest } = props;
            return (
              <li key={key} {...rest}>
                <Person name={row.label} />
              </li>
            );
          }}
          onChange={(_event, target) => {
            if (!target) resetSelection();
            else choose(target);
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Owner"
              inputRef={ownerInput}
              error={selectionError}
              helperText={
                selectionError
                  ? 'Select an assignee before assigning this report.'
                  : intent
                    ? 'Owner change not saved.'
                    : undefined
              }
              slotProps={{
                ...params.slotProps,
                input: {
                  ...params.slotProps.input,
                  startAdornment: (
                    <>
                      {selectedOwner && (
                        <InputAdornment position="start">
                          <Avatar
                            aria-hidden
                            sx={{
                              width: 28,
                              height: 28,
                              fontSize: 12,
                              bgcolor: 'action.selected',
                              color: 'text.primary',
                            }}
                          >
                            {selectedOwner.label
                              .split(' ')
                              .map((part) => part[0])
                              .slice(0, 2)
                              .join('')}
                          </Avatar>
                        </InputAdornment>
                      )}
                      {params.slotProps.input.startAdornment}
                    </>
                  ),
                },
                inputLabel: { ...params.slotProps.inputLabel, shrink: true },
              }}
              placeholder={query.isPending ? 'Loading owner…' : 'Unassigned'}
            />
          )}
        />
        <Tooltip
          title={
            !me
              ? 'Your reviewer eligibility is unavailable. Load more reviewers if available.'
              : selectedOwner?.id === me.id
                ? 'You are already selected'
                : 'Assign to me'
          }
        >
          <span>
            <IconButton
              aria-label="Assign to me"
              disabled={!allowed || !me || selectedOwner?.id === me.id}
              onClick={() => {
                if (me) choose(me);
              }}
            >
              <PersonAddAlt1Outlined />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      {intent && !own && (
        <Stack direction="row" spacing={1}>
          {currentOwner && (
            <Button variant="outlined" disabled={!allowed} onClick={saveSelection}>
              Save owner
            </Button>
          )}
          <Button variant="outlined" disabled={busy} onClick={resetSelection}>
            Cancel
          </Button>
        </Stack>
      )}
      {query.isError && (
        <Alert
          severity="error"
          action={<Button onClick={() => void query.refetch()}>Retry</Button>}
        >
          Assignment unavailable.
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
      {own && !open && !busy && (
        <Button variant="outlined" onClick={() => setOpen(true)}>
          Retry assignment
        </Button>
      )}
      {message && !open && <Alert severity={messageSeverity}>{message}</Alert>}
    </Stack>
  );
  const trigger = (
    <Button
      variant="contained"
      loading={busy}
      disabled={busy || (!allowed && !own)}
      onClick={saveSelection}
    >
      {busy
        ? 'Saving…'
        : own
          ? 'Retry assignment'
          : query.isPending
            ? 'Loading assignment…'
            : 'Assign'}
    </Button>
  );
  return (
    <>
      {render ? (
        query.isPending ? (
          <CircularProgress aria-label="Loading report assignment" />
        ) : (
          render({ control, trigger })
        )
      ) : (
        control
      )}
      <Dialog
        open={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        fullWidth
        maxWidth="sm"
        aria-labelledby="report-assignment-title"
      >
        <DialogTitle id="report-assignment-title">
          {reassignment ? 'Reassign report' : 'Assign report'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={3} sx={{ pt: 1 }}>
            <Typography>
              {reassignment ? 'Reassign to' : 'Assign to'}{' '}
              {selection?.label ??
                options.find((row) => row.id === own?.assignment?.target)?.label ??
                'the selected reviewer'}
              .
            </Typography>
            {reassignment && (
              <TextField
                label="Reassignment reason"
                required
                multiline
                minRows={3}
                value={reason}
                disabled={busy || !!own}
                onChange={(e) => setReason(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 1000 } }}
                helperText="10–1,000 characters. Recorded in the report’s internal activity."
              />
            )}
            {message && <Alert severity="warning">{message}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" disabled={busy} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={
              busy ||
              (!own && (!allowed || !intent)) ||
              (reassignment && [...reason.trim()].length < 10)
            }
            onClick={() => void submit()}
          >
            {busy
              ? 'Saving…'
              : own
                ? 'Retry same assignment'
                : reassignment
                  ? 'Reassign'
                  : 'Assign'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
