import { useMemo, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Link as MuiLink, Paper, Stack, Typography } from '@mui/material';
import type { GridColDef, GridPaginationModel } from '@mui/x-data-grid';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import {
  ideaFilters,
  readIdeaArchive,
  type IdeaFilter,
  type IdeaCursor,
} from '@doji/portal-data/idea-archive';
import { Heading } from '../workspace/RecordPrimitives';
import { WorkspaceDataGrid } from '../workspace/WorkspaceDataGrid';
import { useCursorPageMeta } from '../workspace/useCursorPageMeta';
import { ideaFormats } from './DevelopmentIdeaPreview';

const labels = {
  all: 'All',
  pending: 'Pending review',
  approved: 'Accepted',
  rejected: 'Rejected',
  in_progress: 'In progress',
};
type Row = Awaited<ReturnType<typeof readIdeaArchive>>['items'][number];
const empty: Row[] = [];
export function DevelopmentIdeaQueue({ controller }: { controller: EmployeeSessionController }) {
  const [params] = useSearchParams();
  const value = params.get('filter');
  const filter = ideaFilters.find((item) => item === value) ?? 'all';
  return <IdeaQueue key={filter} controller={controller} filter={filter} />;
}
function IdeaQueue({
  controller,
  filter,
}: {
  controller: EmployeeSessionController;
  filter: IdeaFilter;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [pagination, setPagination] = useState<GridPaginationModel>({ page: 0, pageSize: 20 });
  const [cursors, setCursors] = useState<IdeaCursor[]>([null]);
  const allowed = !!state.session && state.operator?.capabilities.operations_read === true;
  const query = useQuery({
    queryKey: state.session
      ? portalKey(state.session, 'work', {
          area: 'submitted-dojis',
          filter,
          size: String(pagination.pageSize),
          cursor: JSON.stringify(cursors[pagination.page]),
        })
      : ['denied-ideas'],
    enabled: allowed,
    queryFn: ({ signal }) =>
      readIdeaArchive(
        controller,
        filter,
        cursors[pagination.page] ?? null,
        signal,
        pagination.pageSize,
      ),
  });
  const meta = useCursorPageMeta(
    JSON.stringify([state.session, filter, pagination.pageSize]),
    pagination,
    query.data && { items: query.data.items, next_cursor: query.data.next },
  );
  const path = (id: string) => `/moderation/submitted-dojis/${id}?filter=${filter}`;
  const columns = useMemo(() => {
    const definitions: GridColDef<Row>[] = [
      {
        field: 'reference',
        headerName: 'Doji ID',
        renderCell: ({ row, tabIndex }) => (
          <MuiLink
            component={Link}
            to={`/moderation/submitted-dojis/${row.id}?filter=${filter}`}
            tabIndex={tabIndex}
          >
            {row.reference ?? row.id}
          </MuiLink>
        ),
      },
      { field: 'title', headerName: 'Prompt' },
      {
        field: 'kind',
        headerName: 'Type',
        valueGetter: (_, row) => ideaFormats[row.kind] ?? row.kind,
      },
      { field: 'author', headerName: 'Submitted by' },
      { field: 'status', headerName: 'Status', valueGetter: (_, row) => labels[row.reviewState] },
      {
        field: 'at',
        headerName: 'Submitted',
        type: 'dateTime',
        valueGetter: (_, row) => new Date(row.at),
      },
    ];
    return definitions.map((column) => ({
      ...column,
      flex: 1,
      minWidth: 150,
      sortable: false,
      filterable: false,
    }));
  }, [filter]);
  function onPage(next: GridPaginationModel) {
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
        !query.data?.next
      )
        return;
      setCursors((previous) => [...previous.slice(0, next.page), query.data!.next]);
    }
    setPagination(next);
  }
  return (
    <Stack data-table-page spacing={3}>
      <Heading
        title="Submitted Dojis"
        description="Review community ideas. Accepted and rejected submissions stay here."
      />
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="body2">Quick filters:</Typography>
        {ideaFilters.map((value) => (
          <Button
            key={value}
            variant={filter === value ? 'contained' : 'outlined'}
            aria-pressed={filter === value}
            onClick={() => setParams({ filter: value })}
          >
            {labels[value]}
          </Button>
        ))}
      </Stack>
      <Paper sx={{ flex: 1, minHeight: 0 }}>
        <WorkspaceDataGrid
          aria-label="Submitted Dojis"
          rows={query.data?.items ?? empty}
          columns={columns}
          loading={allowed && (query.isPending || query.isFetching)}
          unavailable={!allowed ? 'You do not have permission to read submitted Dojis.' : undefined}
          error={
            allowed && query.isError && !query.isFetching
              ? 'Submitted Dojis could not be loaded.'
              : undefined
          }
          paused={allowed && query.fetchStatus === 'paused'}
          onRetry={() => void query.refetch({ cancelRefetch: false })}
          emptyTitle={
            filter === 'all'
              ? 'No submitted Dojis yet'
              : `No ${labels[filter].toLowerCase()} submissions`
          }
          emptyDescription="Submissions matching this view will appear here."
          rowSelection={false}
          disableColumnFilter
          paginationMode="server"
          rowCount={meta.rowCount}
          paginationMeta={meta.paginationMeta}
          paginationModel={pagination}
          onPaginationModelChange={onPage}
          pageSizeOptions={[5, 10, 20]}
          onRowClick={({ row }) => navigate(path(row.id))}
          sx={{ border: 0 }}
        />
      </Paper>
    </Stack>
  );
}
