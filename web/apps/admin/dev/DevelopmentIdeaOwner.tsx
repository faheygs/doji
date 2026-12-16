import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Alert, Autocomplete, Button, IconButton, Stack, TextField, Tooltip } from '@mui/material';
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';
import { portalKey } from '@doji/portal-data';
import { readCaseAssignees } from '@doji/portal-data/business-assignees';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { IdeaRecord } from '@doji/portal-data/idea-record';
import type { useIdeaCommand } from '../src/connected/useIdeaCommand';
import { Person } from '../src/workspace/RecordPrimitives';

export function DevelopmentIdeaOwner({
  controller,
  data,
  command,
  disabled,
}: {
  controller: EmployeeSessionController;
  data: IdeaRecord;
  command: ReturnType<typeof useIdeaCommand>;
  disabled: boolean;
}) {
  const actor = controller.getSnapshot().operator!;
  const session = controller.getSnapshot().session!;
  const [selected, setSelected] = useState<{ id: string; label: string } | null>(null);
  const [error, setError] = useState(false);
  const mayAssign =
    !data.owner.assignedTo &&
    data.owner.actionable &&
    (data.owner.canAssign || data.owner.canClaim);
  const query = useInfiniteQuery({
    queryKey: portalKey(session, 'work', { ideaAssignees: data.idea.id }),
    initialPageParam: null as string | null,
    enabled: mayAssign && data.owner.canAssign && actor.capabilities.operator_manage === true,
    queryFn: ({ signal, pageParam }) =>
      readCaseAssignees(controller, 'suggestion', data.idea.id, pageParam, signal),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
  const options = [
    ...new Map((query.data?.pages.flatMap((p) => p.items) ?? []).map((v) => [v.id, v])).values(),
  ];
  if (data.owner.canClaim && !options.some((v) => v.id === actor.user_id))
    options.unshift({ id: actor.user_id, label: actor.display_name });
  const current = data.owner.assignedTo
    ? { id: data.owner.assignedTo, label: data.owner.label || 'Assigned reviewer' }
    : null;
  const value = current ?? selected;
  const me = options.find((v) => v.id === actor.user_id);
  async function assign() {
    if (!selected || !options.some((v) => v.id === selected.id)) {
      setError(true);
      return;
    }
    await command.submit({
      id: data.idea.id,
      version: data.idea.version,
      revision: data.owner.revision,
      action: selected.id === actor.user_id && data.owner.canClaim ? 'claim' : 'assign',
      ...(selected.id === actor.user_id && data.owner.canClaim ? {} : { target: selected.id }),
      reason: '',
    });
  }
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
        <Autocomplete
          sx={{ flex: 1, minWidth: 0 }}
          size="small"
          options={current ? [current] : options}
          value={value}
          disableClearable={!!current}
          disabled={disabled || !mayAssign || query.isError}
          getOptionLabel={(v) => v.label}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          onChange={(_, v) => {
            setSelected(v);
            setError(false);
          }}
          renderOption={(props, v) => {
            const { key, ...rest } = props;
            return (
              <li key={key} {...rest}>
                <Person name={v.label} />
              </li>
            );
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Owner"
              placeholder="Unassigned"
              error={error}
              helperText={error ? 'Select an assignee before assigning.' : undefined}
            />
          )}
        />
        <Tooltip title="Assign to me">
          <span>
            <IconButton
              aria-label="Assign to me"
              disabled={disabled || !mayAssign || !me || query.isError}
              onClick={() => {
                if (me) setSelected(me);
                setError(false);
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
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          More reviewers
        </Button>
      )}
      {mayAssign && (
        <Button
          variant="contained"
          loading={command.busy}
          disabled={disabled || query.isError}
          onClick={() => void assign()}
        >
          Assign
        </Button>
      )}
    </Stack>
  );
}
