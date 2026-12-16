import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, List, ListItem, Stack, Typography } from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Person, Section } from '../workspace/RecordPrimitives';
import { assignmentHistoryClient } from './moderation-assignment-history';
import type { AssignmentKind } from './moderation-assignment-client';

export function ModerationAssignmentHistory({
  controller,
  kind,
  id,
}: {
  controller: EmployeeSessionController;
  kind: AssignmentKind;
  id: string;
}) {
  const session = controller.getSnapshot().session!;
  const read = useMemo(() => assignmentHistoryClient(controller), [controller]);
  const query = useInfiniteQuery({
    queryKey: portalKey(session, 'work', { assignmentHistoryV2: kind, id }),
    initialPageParam: null as number | null,
    queryFn: ({ signal, pageParam }) => read(kind, id, pageParam, signal),
    getNextPageParam: (page) => page.next ?? undefined,
  });
  const items = [
    ...new Map(
      (query.data?.pages.flatMap((page) => page.items) ?? []).map((item) => [item.revision, item]),
    ).values(),
  ];
  return (
    <Section title="Assignment history">
      <Stack spacing={2}>
        {query.isPending && <CircularProgress aria-label="Loading assignment history" />}
        {query.isError && (
          <Alert
            severity="error"
            action={
              <Button variant="outlined" onClick={() => void query.refetch()}>
                Retry
              </Button>
            }
          >
            Assignment history could not be loaded.
          </Alert>
        )}
        {!query.isPending && !query.isError && !items.length && (
          <Typography color="text.secondary">No assignment changes recorded.</Typography>
        )}
        <List disablePadding aria-label="Assignment history">
          {items.map((item) => (
            <ListItem key={item.revision} divider disableGutters>
              <Stack spacing={1} sx={{ py: 1 }}>
                <Typography variant="subtitle1">
                  {item.action === 'assignment_cleared'
                    ? 'Assignment cleared (historical)'
                    : `${item.action === 'reassigned' ? 'Reassigned' : 'Assigned'} to ${item.owner_name}`}
                </Typography>
                <Person
                  name={item.actor_name}
                  secondary={new Date(item.occurred_at).toLocaleString()}
                />
                {item.reason && (
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {item.reason}
                  </Typography>
                )}
              </Stack>
            </ListItem>
          ))}
        </List>
        {query.hasNextPage && (
          <Button
            variant="outlined"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            Earlier assignments
          </Button>
        )}
      </Stack>
    </Section>
  );
}
