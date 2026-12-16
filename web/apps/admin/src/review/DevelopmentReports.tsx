import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Link as MuiLink, Paper, Stack, Typography } from '@mui/material';
import { type GridColDef, type GridPaginationModel } from '@mui/x-data-grid';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readPersonalWork, type PersonalFilter } from '@doji/portal-data/personal-work';
import {
  workPage,
  type WorkPage,
  type WorkRow,
  label,
} from '../../../../../website/admin-portal/workflow-contracts.mts';
import { Heading } from '../workspace/RecordPrimitives';
import { WorkspaceDataGrid } from '../workspace/WorkspaceDataGrid';
import { useCursorPageMeta } from '../workspace/useCursorPageMeta';

const emptyRows: WorkRow[] = [];
const pageSizeOptions = [5, 10, 20];
const getRowId = (row: WorkRow) => row.key;

export function DevelopmentReports({
  controller,
  mine,
  workspace = 'moderation',
}: {
  controller: EmployeeSessionController;
  mine: boolean;
  workspace?: 'moderation' | 'business';
}) {
  const state = controller.getSnapshot();
  const [pagination, setPagination] = useState<GridPaginationModel>({ page: 0, pageSize: 20 });
  const [cursors, setCursors] = useState<WorkPage['next_cursor'][]>([null]);
  const [filter, setFilter] = useState('all');
  const navigate = useNavigate();
  const allowed =
    !!state.session &&
    !!state.operator &&
    (mine
      ? (workspace === 'business'
          ? ['business_read', 'legal_read']
          : ['moderation_read', 'operations_read']
        ).some((key) => state.operator!.capabilities[key])
      : state.operator.capabilities.moderation_read === true);
  const query = useQuery({
    enabled: allowed,
    queryKey: state.session
      ? portalKey(state.session, 'work', {
          developmentReports: 'true',
          workspace,
          mine: String(mine),
          filter,
          page: String(pagination.page),
          pageSize: String(pagination.pageSize),
          cursor: JSON.stringify(cursors[pagination.page]),
        })
      : ['denied-reports'],
    queryFn: ({ signal }) =>
      mine
        ? readPersonalWork(
            controller,
            filter as PersonalFilter,
            cursors[pagination.page] ?? null,
            signal,
            pagination.pageSize,
            workspace,
          )
        : controller.read(
            'moderation_read',
            '/staff-workflow/inbox',
            {
              p_kind: 'report',
              p_filter: ['mine', 'unassigned'].includes(filter) ? filter : 'all',
              p_state: filter === 'waiting' ? 'waiting' : 'all',
              p_limit: pagination.pageSize,
              p_after_at: cursors[pagination.page]?.at ?? null,
              p_after_key: cursors[pagination.page]?.key ?? null,
            },
            (value) => {
              const result = workPage(value);
              if (
                result.items.length > pagination.pageSize ||
                result.items.some(
                  (row) =>
                    row.kind !== 'report' ||
                    (filter === 'mine' && row.assigned_to !== state.operator!.user_id) ||
                    (filter === 'unassigned' && row.assigned_to !== null) ||
                    (filter === 'waiting' && row.work_state !== 'waiting'),
                )
              )
                throw Error('Report queue scope could not be verified.');
              return result;
            },
            signal,
          ),
  });
  const pageMeta = useCursorPageMeta(
    JSON.stringify([state.session, workspace, mine, filter, pagination.pageSize]),
    pagination,
    query.data,
  );
  const path = (row: WorkRow) =>
    workspace === 'business'
      ? `/business/my-work/${row.kind}/${row.id}`
      : row.kind === 'report'
        ? `/moderation/${mine ? 'my-work' : 'reports'}/${row.id}`
        : `/moderation/my-work/${row.kind}/${row.id}`;
  const columns = useMemo(() => {
    const definitions: GridColDef<WorkRow>[] = [
      {
        field: 'reference',
        headerName: 'Record ID',
        flex: 1,
        minWidth: 170,
        renderCell: (params) => (
          <MuiLink
            component={Link}
            to={
              workspace === 'business'
                ? `/business/my-work/${params.row.kind}/${params.row.id}`
                : params.row.kind === 'report'
                  ? `/moderation/${mine ? 'my-work' : 'reports'}/${params.row.id}`
                  : `/moderation/my-work/${params.row.kind}/${params.row.id}`
            }
            tabIndex={params.tabIndex}
          >
            {params.row.reference ?? params.row.id}
          </MuiLink>
        ),
      },
      { field: 'subject', headerName: 'Title', flex: 1, minWidth: 180 },
      {
        field: 'kind',
        headerName: 'Type',
        flex: 1,
        minWidth: 100,
        valueGetter: (_value, row) => label(row.kind),
      },
      {
        field: 'work_state',
        headerName: 'Status',
        flex: 1,
        minWidth: 150,
        valueGetter: (_value, row) =>
          row.work_state === 'closed'
            ? 'Completed'
            : row.work_state === 'waiting'
              ? 'Information needed'
              : row.assigned_to
                ? 'In progress'
                : 'Pending',
      },
      {
        field: 'at',
        headerName: 'Received',
        flex: 1,
        minWidth: 170,
        type: 'dateTime',
        valueGetter: (value) => new Date(value as string),
      },
      {
        field: 'due_at',
        headerName: 'Target',
        flex: 1,
        minWidth: 170,
        type: 'dateTime',
        valueGetter: (value) => (value ? new Date(value as string) : null),
      },
    ];
    return definitions.map((column) => ({ ...column, sortable: false }));
  }, [mine, workspace]);
  const changePage = (next: GridPaginationModel) => {
    if (next.pageSize !== pagination.pageSize) {
      setCursors([null]);
      setPagination({ ...next, page: 0 });
      return;
    }
    if (next.page > pagination.page) {
      if (
        query.isFetching ||
        query.isError ||
        next.page !== pagination.page + 1 ||
        !query.data?.next_cursor
      )
        return;
      setCursors((all) => [...all.slice(0, next.page), query.data!.next_cursor]);
    }
    setPagination(next);
  };
  return (
    <Stack data-table-page spacing={3}>
      <Heading
        title={mine ? 'My work' : 'Reports'}
        description={mine ? `Your ${workspace} assignments.` : 'Open reports awaiting review.'}
      />
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', flexShrink: 0 }}
        aria-label="Quick filters"
      >
        <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
          Quick filters:
        </Typography>
        {(mine
          ? [
              ['all', 'All'],
              ['open', 'Open'],
              ['completed', 'Completed'],
            ]
          : [
              ['all', 'All open'],
              ['mine', 'Assigned to me'],
              ['unassigned', 'Unassigned'],
              ['waiting', 'Information needed'],
            ]
        ).map(([value, title]) => (
          <Button
            key={value}
            variant={filter === value ? 'contained' : 'outlined'}
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value!);
              setCursors([null]);
              setPagination((current) => ({ ...current, page: 0 }));
            }}
          >
            {title}
          </Button>
        ))}
      </Stack>
      <Paper sx={{ flex: 1, minHeight: 0, width: '100%' }}>
        <WorkspaceDataGrid
          aria-label={mine ? 'My work' : 'Reports'}
          rows={query.data?.items ?? emptyRows}
          columns={columns}
          getRowId={getRowId}
          loading={allowed && (query.isPending || query.isFetching)}
          unavailable={!allowed ? 'Permission to read this work queue is unavailable.' : undefined}
          error={
            allowed && query.isError && !query.isFetching
              ? mine
                ? 'Your work is unavailable.'
                : 'Reports unavailable.'
              : undefined
          }
          paused={allowed && query.fetchStatus === 'paused'}
          onRetry={() => void query.refetch({ cancelRefetch: false })}
          emptyTitle={mine ? 'No work assigned to you' : 'No open reports'}
          emptyDescription={
            mine
              ? 'Your assignments will appear here.'
              : 'New reports will appear here when they are received.'
          }
          filtered={filter !== 'all'}
          onClearFilters={() => {
            setFilter('all');
            setCursors([null]);
            setPagination((current) => ({ ...current, page: 0 }));
          }}
          rowSelection={false}
          disableColumnFilter
          paginationMode="server"
          rowCount={pageMeta.rowCount}
          paginationMeta={pageMeta.paginationMeta}
          paginationModel={pagination}
          onPaginationModelChange={changePage}
          pageSizeOptions={pageSizeOptions}
          onRowClick={(params) => navigate(path(params.row))}
          sx={{ border: 0 }}
        />
      </Paper>
    </Stack>
  );
}
