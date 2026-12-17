import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readAccessEmployees } from '@doji/portal-data/employee-access';

export function useAccessEmployees(controller?: EmployeeSessionController, ids?: string[]) {
  const state = controller?.getSnapshot();
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  useEffect(() => {
    const timer = setTimeout(() => { setTerm(search.trim()); setCursors([null]); }, 250);
    return () => clearTimeout(timer);
  }, [search]);
  const after = cursors.at(-1) ?? null;
  const options = ids ? { ids: [...ids].sort() } : { search: term, after };
  const query = useQuery({
    queryKey: state?.session ? portalKey(state.session, 'team', { view: 'access-employees', filter: JSON.stringify(options) }) : ['disabled-employees'],
    enabled: !!controller?.employeeAccessEnabled && state?.phase === 'ready' && state.operator?.capabilities.operator_manage === true,
    queryFn: ({ signal }) => readAccessEmployees(controller!, options, signal),
  });
  const employees = query.data?.employees ?? [];
  return { query, employees, search, setSearch, searching: search.trim() !== term, hasMore: query.data?.hasMore === true,
    hasPrevious: cursors.length > 1,
    next: () => { const last = employees.at(-1); if (last && query.data?.hasMore) setCursors([...cursors, last.id]); },
    previous: () => setCursors(current => current.length > 1 ? current.slice(0, -1) : current),
  };
}
export function EmployeeSearchStatus({ directory }: { directory: ReturnType<typeof useAccessEmployees> }) {
  if (directory.query.isError) return <Alert severity="error" action={<Button onClick={() => void directory.query.refetch()}>Retry</Button>}>Employees could not be loaded.</Alert>;
  if (directory.query.fetchStatus === 'paused') return <Typography role="status">Waiting for a connection.</Typography>;
  return <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
    {(directory.query.isFetching || directory.searching) && <Typography role="status" variant="body2">Loading employees…</Typography>}
    {(directory.hasPrevious || directory.hasMore) && <>
      <Button size="small" disabled={!directory.hasPrevious || directory.query.isFetching || directory.searching} onClick={directory.previous}>Previous</Button>
      <Button size="small" disabled={!directory.hasMore || directory.query.isFetching || directory.searching} onClick={directory.next}>Next</Button>
    </>}
  </Stack>;
}
