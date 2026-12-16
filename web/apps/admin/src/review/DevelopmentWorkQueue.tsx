import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Button,
  Link as MuiLink,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { type GridColDef, type GridPaginationModel } from '@mui/x-data-grid';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import {
  readEmployeeQueue,
  canReadQueue,
  type EmployeeQueue,
  type QueueCursor,
  type WorkRow,
} from '@doji/portal-data/employee-queues';
import { Heading } from '../workspace/RecordPrimitives';
import { RecordGrid } from '../workspace/RecordGrid';
import { label } from '../../../../../website/admin-portal/workflow-contracts.mts';
import { WorkspaceDataGrid } from '../workspace/WorkspaceDataGrid';
import { useCursorPageMeta } from '../workspace/useCursorPageMeta';

const emptyRows: WorkRow[] = [];
const pageSizeOptions = [5, 10, 20];
const getRowId = (row: WorkRow) => row.key;
const emptyTitles: Record<EmployeeQueue, string> = {
  'my-work': 'No work assigned to you',
  'trust-safety': 'No reports to review',
  'restricted-safety': 'No open removal requests',
  'community-ideas': 'No submitted Dojis to review',
  businesses: 'No business applications to review',
  'business-privacy': 'No privacy requests to review',
};

export function developmentWorkPath(row: WorkRow) {
  if (row.kind === 'report') return '/moderation/reports/' + row.id;
  if (row.kind === 'suggestion') return '/moderation/submitted-dojis/' + row.id;
  if (row.kind === 'external_intake')
    return '/moderation/removal-requests/external_intake/' + row.id;
  if (row.kind === 'appeal') return '/moderation/reports/appeal/' + row.id;
  return '/business/work/' + row.kind + '/' + row.id;
}
export const developmentWorkColumns: GridColDef<WorkRow>[] = [
  {
    field: 'reference',
    headerName: 'Record ID',
    flex: 1,
    minWidth: 170,
    renderCell: ({ row, tabIndex }) => (
      <MuiLink component={Link} tabIndex={tabIndex} to={developmentWorkPath(row)}>
        {row.reference ?? row.id}
      </MuiLink>
    ),
  },
  { field: 'subject', headerName: 'Title', flex: 1, minWidth: 170 },
  {
    field: 'report_source',
    headerName: 'Source',
    flex: 1,
    minWidth: 140,
    valueGetter: (_, row) => (row.report_source === 'system_flagged' ? 'System flagged' : '—'),
  },
  {
    field: 'kind',
    headerName: 'Type',
    flex: 1,
    minWidth: 140,
    valueGetter: (_, row) => label(row.kind),
  },
  {
    field: 'work_state',
    headerName: 'Status',
    flex: 1,
    minWidth: 140,
    valueGetter: (_, row) =>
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
    minWidth: 150,
    type: 'dateTime',
    valueGetter: (value) => new Date(value as string),
  },
  {
    field: 'due_at',
    headerName: 'Target',
    flex: 1,
    minWidth: 150,
    type: 'dateTime',
    valueGetter: (value) => (value ? new Date(value as string) : null),
  },
];
const cursorColumns = developmentWorkColumns.map((column) => ({
  ...column,
  sortable: false,
  filterable: false,
}));
export function DevelopmentWorkQueue({
  controller,
  area: initialArea,
  title,
  removalsOnly = false,
}: {
  controller: EmployeeSessionController;
  area: EmployeeQueue;
  title: string;
  removalsOnly?: boolean;
}) {
  const state = controller.getSnapshot();
  const [restricted, setRestricted] = useState(false);
  const area = removalsOnly ? (restricted ? 'restricted-safety' : 'trust-safety') : initialArea;
  const allowed = !!state.operator && canReadQueue(state.operator, area);
  const [pagination, setPagination] = useState<GridPaginationModel>({ page: 0, pageSize: 20 });
  const [cursors, setCursors] = useState<QueueCursor[]>([null]);
  const [closed, setClosed] = useState(false);
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: state.session
      ? portalKey(state.session, 'work', {
          area,
          kind: removalsOnly ? 'external_intake' : 'all',
          closed: String(closed),
          page: String(pagination.page),
          size: String(pagination.pageSize),
          cursor: JSON.stringify(cursors[pagination.page]),
        })
      : ['denied-work'],
    enabled: allowed && !!state.session,
    queryFn: ({ signal }) =>
      readEmployeeQueue(
        controller,
        area,
        cursors[pagination.page] ?? null,
        signal,
        closed,
        pagination.pageSize,
        removalsOnly ? 'external_intake' : undefined,
      ),
  });
  const pageMeta = useCursorPageMeta(
    JSON.stringify([state.session, area, closed, pagination.pageSize]),
    pagination,
    query.data,
  );
  const safety = removalsOnly || area === 'restricted-safety';
  const onPage = (next: GridPaginationModel) => {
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
      setCursors((previous) => [...previous.slice(0, next.page), query.data!.next_cursor]);
    }
    setPagination(next);
  };
  return (
    <Stack data-table-page spacing={3}>
      <Heading title={title} description="Review, assign and follow through." />
      {safety && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          {removalsOnly && state.operator?.capabilities.legal_read && (
            <TextField
              select
              size="small"
              label="Queue"
              value={restricted ? 'restricted' : 'standard'}
              sx={{ minWidth: 180 }}
              onChange={(event) => {
                setRestricted(event.target.value === 'restricted');
                setCursors([null]);
                setPagination((current) => ({ ...current, page: 0 }));
              }}
            >
              <MenuItem value="standard">Standard</MenuItem>
              <MenuItem value="restricted">Restricted</MenuItem>
            </TextField>
          )}
          <Typography variant="body2">Quick filters:</Typography>
          {[false, true].map((value) => (
            <Button
              key={String(value)}
              variant={closed === value ? 'contained' : 'outlined'}
              onClick={() => {
                setClosed(value);
                setCursors([null]);
                setPagination((current) => ({ ...current, page: 0 }));
              }}
            >
              {value ? 'Completed' : 'Open'}
            </Button>
          ))}
        </Stack>
      )}
      <Paper sx={{ flex: 1, minHeight: 0 }}>
        <WorkspaceDataGrid
          aria-label={title}
          rows={query.data?.items ?? emptyRows}
          columns={cursorColumns}
          getRowId={getRowId}
          loading={allowed && (query.isPending || query.isFetching)}
          unavailable={!allowed ? 'You do not have permission to read this queue.' : undefined}
          error={
            allowed && query.isError && !query.isFetching
              ? 'This queue is unavailable. Try loading it again.'
              : undefined
          }
          paused={allowed && query.fetchStatus === 'paused'}
          onRetry={() => void query.refetch({ cancelRefetch: false })}
          emptyTitle={
            closed
              ? 'No completed records'
              : removalsOnly
                ? 'No open removal requests'
                : emptyTitles[area]
          }
          emptyDescription={
            closed
              ? 'Completed records will appear here.'
              : 'New records will appear here when they are received.'
          }
          rowSelection={false}
          disableColumnFilter
          paginationMode="server"
          rowCount={pageMeta.rowCount}
          paginationMeta={pageMeta.paginationMeta}
          paginationModel={pagination}
          onPaginationModelChange={onPage}
          pageSizeOptions={pageSizeOptions}
          onRowClick={({ row }) => navigate(developmentWorkPath(row))}
          sx={{ border: 0 }}
        />
      </Paper>
      <Typography variant="caption" color="text.secondary">
        Staging supplies oldest-first cursor pages. Whole-queue column sorting and filtering are not
        supported by this read contract.
      </Typography>
    </Stack>
  );
}
export function DevelopmentHrWork({ mine }: { mine: boolean }) {
  return (
    <Stack data-table-page spacing={3}>
      <Heading
        title={mine ? 'My work' : 'All records'}
        description="Review, assign and follow through. Completed work stays in this same view."
      />
      <RecordGrid
        label="HR work records"
        rows={[]}
        columns={developmentWorkColumns}
        unavailable="HR work records are not connected. No sample records or zero-work claim are shown."
      />
    </Stack>
  );
}
