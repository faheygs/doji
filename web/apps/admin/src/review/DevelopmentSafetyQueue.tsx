import { useMemo, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  Link as MuiLink,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type {
  GridColDef,
  GridPaginationModel,
  GridFilterModel,
  GridSortModel,
} from '@mui/x-data-grid';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { canReadQueue } from '@doji/portal-data/employee-queues';
import {
  readModerationQueue,
  queueFields,
  type QueueField,
  type QueueQuery,
  type ModerationQueueRow,
} from './moderation-queue';
import { Heading } from '../workspace/RecordPrimitives';
import { WorkspaceDataGrid } from '../workspace/WorkspaceDataGrid';
import { useCursorPageMeta } from '../workspace/useCursorPageMeta';
import { useQueueReturnState } from '../workspace/useQueueReturnState';
import { moderationQueueColumns } from './moderation-queue-columns';

const empty: ModerationQueueRow[] = [];
const sizes = [5, 10, 20];
const rowId = (row: ModerationQueueRow) => row.id;
export function DevelopmentSafetyQueue({
  controller,
  removals = false,
}: {
  controller: EmployeeSessionController;
  removals?: boolean;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [params, setParams] = useSearchParams();
  const location = useLocation(),
    navigate = useNavigate();
  const kind = removals ? 'external_intake' : params.get('type') === 'appeal' ? 'appeal' : 'report';
  const closed = params.get('status') === 'completed';
  const status = closed
    ? 'completed'
    : kind !== 'appeal' && params.get('status') === 'information_needed'
      ? 'information_needed'
      : 'open';
  const restricted = params.get('queue') === 'restricted';
  const owner =
    params.get('owner') === 'mine'
      ? 'mine'
      : params.get('owner') === 'unassigned'
        ? 'unassigned'
        : 'all';
  const area = restricted ? 'restricted-safety' : 'trust-safety';
  const allowed = !!state.session && !!state.operator && canReadQueue(state.operator, area);
  const sortField = params.get('sort') as QueueField;
  const direction = params.get('direction') === 'desc' ? 'desc' : 'asc';
  const sortModel: GridSortModel = useMemo(
    () => (queueFields.includes(sortField) ? [{ field: sortField, sort: direction }] : []),
    [sortField, direction],
  );
  const filterField = params.get('field'),
    filterOperator = params.get('operator'),
    filterValue = params.get('value') ?? '';
  const filterModel: GridFilterModel = useMemo(
    () => ({
      items:
        filterField &&
        filterOperator &&
        moderationQueueColumns.some(
          (column) =>
            column.field === filterField &&
            column.filterOperators?.some((operator) => operator.value === filterOperator),
        )
          ? [{ id: 1, field: filterField, operator: filterOperator, value: filterValue }]
          : [],
    }),
    [filterField, filterOperator, filterValue],
  );
  const columnFilter: QueueQuery['filter'] =
    filterModel.items.length > 0 &&
    filterField &&
    filterField !== 'at' &&
    queueFields.includes(filterField as QueueField) &&
    filterOperator &&
    (filterValue || ['isEmpty', 'isNotEmpty'].includes(filterOperator))
      ? { field: filterField as QueueField, operator: filterOperator, value: filterValue }
      : null;
  const scope = JSON.stringify([kind, status, area, owner, sortModel, columnFilter]);
  const { pagination, cursors, setPosition, returnState } = useQueueReturnState(
    JSON.stringify(state.session),
    scope,
  );
  const query = useQuery({
    enabled: allowed,
    queryKey: state.session
      ? portalKey(state.session, 'work', {
          safetyQueue: 'v2',
          area,
          kind,
          status,
          sort: JSON.stringify(sortModel),
          filter: JSON.stringify(columnFilter),
          owner,
          size: String(pagination.pageSize),
          cursor: JSON.stringify(cursors[pagination.page]),
        })
      : ['denied-safety-queue'],
    queryFn: ({ signal }) =>
      readModerationQueue(
        controller,
        {
          kind,
          queue: restricted ? 'restricted_safety' : 'moderation',
          state: status,
          owner,
          size: pagination.pageSize,
          cursor: cursors[pagination.page] ?? null,
          sort: (sortModel[0]?.field as QueueField) ?? 'at',
          direction: sortModel[0]?.sort === 'desc' ? 'desc' : 'asc',
          filter: columnFilter,
        },
        signal,
      ),
  });
  const meta = useCursorPageMeta(
    JSON.stringify([state.session, scope, pagination.pageSize]),
    pagination,
    query.data,
  );
  const prefix = removals
    ? '/moderation/removal-requests/external_intake/'
    : kind === 'appeal'
      ? '/moderation/reports/appeal/'
      : '/moderation/reports/';
  const columns = useMemo(
    () =>
      moderationQueueColumns.map(
        (column): GridColDef<ModerationQueueRow> => ({
          ...column,
          ...(column.field === 'reference'
            ? {
                renderCell: ({ row, tabIndex }) => (
                  <MuiLink
                    component={Link}
                    to={prefix + row.id + location.search}
                    state={returnState}
                    tabIndex={tabIndex}
                  >
                    {row.reference ?? row.id}
                  </MuiLink>
                ),
              }
            : {}),
        }),
      ),
    [prefix, location.search, returnState],
  );
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (key === 'status') for (const field of ['field', 'operator', 'value']) next.delete(field);
    next.set(key, value);
    setParams(next, { replace: true, state: null });
  }
  function setGridFilter(model: GridFilterModel) {
    const next = new URLSearchParams(params),
      item = model.items[0];
    for (const key of ['field', 'operator', 'value']) next.delete(key);
    if (item) {
      next.set('field', item.field);
      next.set('operator', item.operator);
      next.set('value', String(item.value ?? ''));
    }
    setParams(next, { replace: true, state: null });
  }
  function setGridSort(model: GridSortModel) {
    const next = new URLSearchParams(params),
      item = model[0];
    next.delete('sort');
    next.delete('direction');
    if (item?.sort) {
      next.set('sort', item.field);
      next.set('direction', item.sort);
    }
    setParams(next, { replace: true, state: null });
  }
  function page(next: GridPaginationModel) {
    if (next.pageSize !== pagination.pageSize) {
      setPosition({ pagination: { ...next, page: 0 }, cursors: [null] });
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
      setPosition({
        pagination: next,
        cursors: [...cursors.slice(0, next.page), query.data.next_cursor],
      });
    } else setPosition({ pagination: next, cursors });
  }
  const title = removals ? 'Removal requests' : 'Reports';
  return (
    <Stack data-table-page spacing={3}>
      <Heading
        title={title}
        description={
          removals
            ? 'Review removal requests and their outcomes.'
            : 'Reports and appeals, from intake through resolution.'
        }
      />
      <Stack
        direction="row"
        sx={{ gap: 1.5, alignItems: 'center', flexWrap: 'wrap', flexShrink: 0 }}
      >
        {!removals && (
          <TextField
            select
            size="small"
            label="Record type"
            value={kind}
            sx={{ minWidth: 165 }}
            onChange={(event) => filter('type', event.target.value)}
          >
            <MenuItem value="report">Reports</MenuItem>
            <MenuItem value="appeal">Appeals</MenuItem>
          </TextField>
        )}
        {(state.operator?.capabilities.legal_read || restricted) && (
          <TextField
            select
            size="small"
            label="Queue"
            value={restricted ? 'restricted' : 'standard'}
            sx={{ minWidth: 165 }}
            onChange={(event) => filter('queue', event.target.value)}
          >
            <MenuItem value="standard">Standard</MenuItem>
            <MenuItem value="restricted">Restricted</MenuItem>
          </TextField>
        )}
        <TextField
          select
          size="small"
          label="Owner"
          value={owner}
          sx={{ minWidth: 180 }}
          onChange={(event) => filter('owner', event.target.value)}
        >
          <MenuItem value="all">Anyone</MenuItem>
          <MenuItem value="mine">Assigned to me</MenuItem>
          <MenuItem value="unassigned">Unassigned</MenuItem>
        </TextField>
        <Typography variant="body2">Quick filters:</Typography>
        {(kind === 'appeal'
          ? ['open', 'completed']
          : ['open', 'information_needed', 'completed']
        ).map((choice) => (
          <Button
            key={choice}
            aria-pressed={status === choice}
            variant={status === choice ? 'contained' : 'outlined'}
            onClick={() => filter('status', choice)}
          >
            {choice === 'open'
              ? 'Open'
              : choice === 'information_needed'
                ? 'Information needed'
                : 'Completed'}
          </Button>
        ))}
      </Stack>
      <Paper sx={{ flex: 1, minHeight: 0, width: '100%' }}>
        <WorkspaceDataGrid
          aria-label={title}
          rows={query.data?.items ?? empty}
          columns={columns}
          getRowId={rowId}
          loading={allowed && (query.isPending || query.isFetching)}
          unavailable={!allowed ? 'You do not have permission to read this queue.' : undefined}
          error={
            allowed && query.isError && !query.isFetching
              ? 'This queue is unavailable. Try loading it again.'
              : undefined
          }
          paused={allowed && query.fetchStatus === 'paused'}
          onRetry={() => void query.refetch({ cancelRefetch: false })}
          emptyTitle={`No ${closed ? 'completed' : 'open'} ${kind === 'appeal' ? 'appeals' : removals ? 'removal requests' : 'reports'}`}
          emptyDescription="Records will appear here when they match this view."
          filtered={owner !== 'all' || !!columnFilter}
          onClearFilters={() => {
            const next = new URLSearchParams(params);
            for (const key of ['owner', 'field', 'operator', 'value']) next.delete(key);
            setParams(next, { replace: true, state: null });
          }}
          rowSelection={false}
          sortingMode="server"
          sortModel={sortModel}
          onSortModelChange={setGridSort}
          filterMode="server"
          filterModel={filterModel}
          onFilterModelChange={setGridFilter}
          paginationMode="server"
          rowCount={meta.rowCount}
          paginationMeta={meta.paginationMeta}
          paginationModel={pagination}
          onPaginationModelChange={page}
          pageSizeOptions={sizes}
          onRowClick={({ row }) =>
            navigate(prefix + row.id + location.search, { state: returnState })
          }
          sx={{ border: 0 }}
        />
      </Paper>
    </Stack>
  );
}
