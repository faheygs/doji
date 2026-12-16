import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {
  DataGrid,
  useGridApiContext,
  type DataGridProps,
  type GridValidRowModel,
} from '@mui/x-data-grid';

type TableState = {
  emptyTitle?: string | undefined;
  emptyDescription?: string | undefined;
  unavailable?: ReactNode;
  error?: ReactNode;
  paused?: boolean | undefined;
  filtered?: boolean | undefined;
  onClearFilters?: (() => void) | undefined;
  onRetry?: (() => void) | undefined;
};
const StateContext = createContext<TableState>({});
const emptyRows: never[] = [];
const loadingOverlay = { variant: 'linear-progress', noRowsVariant: 'skeleton' } as const;
const loadingPagination = () => 'Loading records…';

function TableMessage({ noResults = false }: { noResults?: boolean }) {
  const state = useContext(StateContext);
  const api = useGridApiContext();
  const blocked = state.error || state.unavailable || state.paused;
  const filtered = !blocked && (noResults || state.filtered);
  const Icon = blocked ? InfoOutlined : filtered ? SearchOffOutlined : InboxOutlined;
  return (
    <Stack
      role={state.error ? 'alert' : 'status'}
      spacing={1.5}
      sx={{
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        p: 3,
        textAlign: 'center',
      }}
    >
      <Icon color={state.error ? 'error' : 'disabled'} sx={{ fontSize: 36 }} />
      <Typography variant="h6" component="p">
        {state.error
          ? 'Unable to load records'
          : state.unavailable
            ? 'Records unavailable'
            : state.paused
              ? 'Connection paused'
              : filtered
                ? 'No matching records'
                : (state.emptyTitle ?? 'Nothing to show yet')}
      </Typography>
      <Typography color="text.secondary" sx={{ maxWidth: 480 }}>
        {state.error ||
          state.unavailable ||
          (state.paused
            ? 'Reconnect to continue loading this table.'
            : filtered
              ? 'Try another filter to find the records you need.'
              : (state.emptyDescription ?? 'Records will appear here when they are available.'))}
      </Typography>
      {state.error && state.onRetry && (
        <Button variant="outlined" onClick={state.onRetry}>
          Retry
        </Button>
      )}
      {filtered && (
        <Button
          variant="outlined"
          onClick={() => {
            api.current.setFilterModel({ items: [], quickFilterValues: [] });
            state.onClearFilters?.();
          }}
        >
          Clear filters
        </Button>
      )}
    </Stack>
  );
}
function EmptyOverlay() {
  return <TableMessage />;
}
function NoResultsOverlay() {
  return <TableMessage noResults />;
}
const statusSlots = { noRowsOverlay: EmptyOverlay, noResultsOverlay: NoResultsOverlay };

/** MUI owns grid behavior; only its documented empty/result slots carry Doji copy. */
export function WorkspaceDataGrid<R extends GridValidRowModel>({
  emptyTitle,
  emptyDescription,
  unavailable,
  error,
  paused,
  filtered,
  onClearFilters,
  onRetry,
  slots,
  slotProps,
  localeText,
  rows = emptyRows,
  loading = false,
  hideFooter = false,
  ...props
}: DataGridProps<R> & TableState) {
  const state = useMemo(
    () => ({
      emptyTitle,
      emptyDescription,
      unavailable,
      error,
      paused,
      filtered,
      onClearFilters,
      onRetry,
    }),
    [emptyTitle, emptyDescription, unavailable, error, paused, filtered, onClearFilters, onRetry],
  );
  const gridSlots = useMemo(() => ({ ...slots, ...statusSlots }), [slots]);
  const gridSlotProps = useMemo(() => ({ ...slotProps, loadingOverlay }), [slotProps]);
  const gridLocale = useMemo(
    () => ({
      ...localeText,
      ...(loading && rows.length === 0 ? { paginationDisplayedRows: loadingPagination } : {}),
    }),
    [localeText, loading, rows.length],
  );
  const blocked = !!(unavailable || error || paused);
  return (
    <StateContext.Provider value={state}>
      <Box
        aria-busy={!blocked && loading}
        sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, height: '100%' }}
      >
        <DataGrid
          {...props}
          rows={blocked ? emptyRows : rows}
          loading={!blocked && loading}
          hideFooter={blocked || hideFooter}
          slots={gridSlots}
          slotProps={gridSlotProps}
          localeText={gridLocale}
        />
      </Box>
    </StateContext.Provider>
  );
}
