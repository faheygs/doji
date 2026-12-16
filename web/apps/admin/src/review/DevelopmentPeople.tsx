import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Link as MuiLink,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { GridColDef } from '@mui/x-data-grid';
import { portalKey } from '@doji/portal-data';
import { readEmployeeTeam } from '@doji/portal-data/employee-team';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Heading, Person, Section } from '../workspace/RecordPrimitives';
import { RecordGrid } from '../workspace/RecordGrid';

export function useDevelopmentTeam(controller: EmployeeSessionController) {
  const state = controller.getSnapshot();
  const permitted = state.operator?.capabilities.operator_manage === true;
  const query = useQuery({
    queryKey: state.session
      ? portalKey(state.session, 'team', { read: 'directory' })
      : ['denied-team'],
    enabled: permitted && !!state.session,
    queryFn: ({ signal }) => readEmployeeTeam(controller, signal),
  });
  return { query, permitted, rows: query.isError || !permitted ? [] : (query.data ?? []) };
}
type Employee = Awaited<ReturnType<typeof readEmployeeTeam>>[number];
export function DevelopmentDirectory({ controller }: { controller: EmployeeSessionController }) {
  const { query, permitted, rows } = useDevelopmentTeam(controller);
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const hierarchy = params.get('view') === 'hierarchy';
  const activeRows = useMemo(() => rows.filter((row) => row.status === 'active'), [rows]);
  const columns = useMemo<GridColDef<Employee>[]>(
    () => [
      {
        field: 'name',
        headerName: 'Employee',
        flex: 1,
        minWidth: 160,
        renderCell: ({ row, tabIndex }) => (
          <MuiLink component={Link} tabIndex={tabIndex} to={pathname + '/' + row.id}>
            <Person name={row.name} noWrap />
          </MuiLink>
        ),
      },
      { field: 'email', headerName: 'Work email', flex: 1, minWidth: 180 },
      { field: 'team', headerName: 'Team', flex: 1, valueGetter: () => 'Not available' },
      { field: 'title', headerName: 'Job title', flex: 1, valueGetter: () => 'Not available' },
    ],
    [pathname],
  );
  const unavailable = !permitted
    ? 'Directory access is not available for this employee. The current Staging directory contract requires access-management permission.'
    : query.isError
      ? 'Employee directory unavailable. The Staging read failed.'
      : undefined;
  return (
    <Stack data-table-page={!hierarchy || undefined} spacing={3}>
      <Heading
        title="Employee directory"
        description="Find a teammate and their work information."
        action={
          <ToggleButtonGroup
            exclusive
            value={hierarchy ? 'hierarchy' : 'table'}
            aria-label="Directory view"
            onChange={(_, value: string | null) => {
              if (value) setParams(value === 'hierarchy' ? { view: value } : {});
            }}
          >
            <ToggleButton value="table">Table</ToggleButton>
            <ToggleButton value="hierarchy">Hierarchy</ToggleButton>
          </ToggleButtonGroup>
        }
      />
      {hierarchy && query.isError && (
        <Alert
          severity="error"
          action={
            <Button onClick={() => void query.refetch({ cancelRefetch: false })}>Retry</Button>
          }
        >
          {unavailable}
        </Alert>
      )}
      {hierarchy ? (
        <Section title="Reporting hierarchy">
          <Typography>
            Reporting lines are not available from the connected Staging employee contract. No
            manager relationships have been inferred.
          </Typography>
        </Section>
      ) : (
        <RecordGrid
          label="Employee directory"
          rows={activeRows}
          columns={columns}
          loading={permitted && (query.isPending || query.isFetching)}
          unavailable={!permitted ? unavailable : undefined}
          error={permitted && query.isError && !query.isFetching ? unavailable : undefined}
          paused={permitted && query.fetchStatus === 'paused'}
          onRetry={() => void query.refetch({ cancelRefetch: false })}
          emptyTitle="No active employees"
          emptyDescription="Active employees will appear in the directory when their access is ready."
        />
      )}
    </Stack>
  );
}
export function DevelopmentEmployeeDetail({
  controller,
}: {
  controller: EmployeeSessionController;
}) {
  const { id } = useParams();
  const { pathname } = useLocation();
  const { query, rows, permitted } = useDevelopmentTeam(controller);
  const employee = rows.find((row) => row.id === id && row.status === 'active');
  return (
    <Stack spacing={3}>
      <Button
        component={Link}
        to={pathname.slice(0, pathname.lastIndexOf('/'))}
        sx={{ alignSelf: 'flex-start' }}
      >
        Back
      </Button>
      <Heading
        title={employee?.name ?? 'Employee'}
        description={employee?.email ?? 'Work information'}
      />
      <Section title="Work information">
        {employee ? (
          <Stack spacing={2}>
            <Person name={employee.name} secondary={employee.email} size={64} />
            <Typography>Team: Not available</Typography>
            <Typography>Job title: Not available</Typography>
            <Typography>Reports to: Not available</Typography>
          </Stack>
        ) : (
          <Typography>
            {!permitted
              ? 'Directory permission required.'
              : query.isPending
                ? 'Loading employee…'
                : 'Employee unavailable.'}
          </Typography>
        )}
      </Section>
    </Stack>
  );
}
