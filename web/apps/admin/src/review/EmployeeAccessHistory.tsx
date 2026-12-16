import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Divider, Stack, Typography } from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readAccessHistory } from '@doji/portal-data/employee-access';
import { EmployeeAccessHistoryEntry, type HistoryPerson } from './EmployeeAccessHistoryEntry';
export function EmployeeAccessHistory({ controller, target, people }: { controller: EmployeeSessionController; target: string; people: HistoryPerson[] }) {
  const [cursors, setCursors] = useState<({ at: string; id: string } | null)[]>([null]);
  const [page, setPage] = useState(0);
  const state = controller.getSnapshot();
  const query = useQuery({
    queryKey: state.session ? portalKey(state.session, 'team', { history: target, cursor: JSON.stringify(cursors[page]) }) : ['denied-access-history'],
    enabled: !!state.session && state.operator?.capabilities.operator_manage === true,
    queryFn: ({ signal }) => readAccessHistory(controller, target, cursors[page] ?? null, signal),
  });
  return <Stack component="section" aria-label="History" spacing={1} sx={{ pt: 2 }}>
    <Typography component="h3" variant="subtitle1">History</Typography>
    <Stack divider={<Divider />}>
      {query.isPending && <Typography role="status">Loading history…</Typography>}
      {query.isError && <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>History could not be loaded.</Alert>}
      {!query.isError && query.data?.map(row => <EmployeeAccessHistoryEntry key={row.request_id} row={row} people={people} />)}
      {query.isSuccess && !query.data.length && <Typography>No changes yet.</Typography>}
      {(page > 0 || query.data?.length === 20) && <Stack direction="row" spacing={1}>
        <Button variant="outlined" disabled={!page || query.isFetching} onClick={() => setPage(p => p - 1)}>Newer</Button>
        <Button variant="outlined" disabled={query.isError || query.isFetching || query.data?.length !== 20} onClick={() => {
          const last = query.data?.at(-1); if (!last) return;
          setCursors(values => [...values.slice(0, page + 1), { at: last.occurred_at, id: last.request_id }]); setPage(p => p + 1);
        }}>Older</Button>
      </Stack>}
    </Stack>
  </Stack>;
}
