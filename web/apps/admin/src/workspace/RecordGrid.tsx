import { useMemo, useState, type ReactNode } from 'react';
import Paper from '@mui/material/Paper';
import {
  type GridColDef,
  type GridColumnVisibilityModel,
  type GridFilterModel,
  type GridValidRowModel,
} from '@mui/x-data-grid';
import { FilterPresetToolbar } from './FilterPresetToolbar';
import type { FilterPreset } from './filter-presets';
import { WorkspaceDataGrid } from './WorkspaceDataGrid';

const initialState = { pagination: { paginationModel: { page: 0, pageSize: 20 } } };
const pageSizeOptions = [5, 10, 20];
const presetSlots = { toolbar: FilterPresetToolbar };

export function RecordGrid<R extends GridValidRowModel>({
  rows,
  columns,
  label,
  presets,
  initialVisibility,
  unavailable,
  loading = false,
  emptyTitle,
  emptyDescription,
  error,
  paused,
  onRetry,
}: {
  rows: R[];
  columns: GridColDef<R>[];
  label: string;
  presets?: FilterPreset[];
  initialVisibility?: GridColumnVisibilityModel;
  unavailable?: ReactNode;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  error?: ReactNode;
  paused?: boolean;
  onRetry?: () => void;
}) {
  const gridInitialState = useMemo(
    () =>
      initialVisibility
        ? { ...initialState, columns: { columnVisibilityModel: initialVisibility } }
        : initialState,
    [initialVisibility],
  );
  const [filterModel, setFilterModel] = useState<GridFilterModel>({ items: [] });
  const presetProps = useMemo(
    () =>
      presets
        ? {
            filterModel,
            onFilterModelChange: setFilterModel,
            showToolbar: true,
            slots: presetSlots,
            slotProps: {
              toolbar: {
                presetOptions: presets,
                presetModel: filterModel,
                onPresetChange: setFilterModel,
              },
            },
          }
        : {},
    [filterModel, presets],
  );
  return (
    <Paper sx={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', flexDirection: 'column' }}>
      <WorkspaceDataGrid
        aria-label={label}
        rows={rows}
        columns={columns}
        initialState={gridInitialState}
        pageSizeOptions={pageSizeOptions}
        rowSelection={false}
        loading={loading}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        unavailable={unavailable}
        error={error}
        paused={paused}
        onRetry={onRetry}
        sx={{ border: 0 }}
        {...presetProps}
      />
    </Paper>
  );
}
