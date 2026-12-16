import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { DataGridProps, GridColDef } from '@mui/x-data-grid';
import { RecordGrid } from './RecordGrid';

const captured = vi.hoisted(() => ({ props: undefined as DataGridProps | undefined }));
vi.mock('@mui/x-data-grid', () => ({
  DataGrid: (props: DataGridProps) => {
    captured.props = props;
    return null;
  },
}));
it('preserves native grid behavior with the shared loading and empty-state slots', () => {
  const rows = [{ id: 'RPT-1', title: 'Sample report' }];
  const columns: GridColDef[] = [{ field: 'title' }];
  const { rerender } = render(<RecordGrid rows={rows} columns={columns} label="Records" />);
  const first = captured.props!;
  expect(first.rows).toBe(rows);
  expect(first.columns).toBe(columns);
  expect(first.checkboxSelection).toBeUndefined();
  expect(first.rowSelection).toBe(false);
  expect(first.initialState).toEqual({
    pagination: { paginationModel: { page: 0, pageSize: 20 } },
  });
  expect(first.pageSizeOptions).toEqual([5, 10, 20]);
  expect(first.sx).toEqual({ border: 0 });
  expect(Object.keys(first).sort()).toEqual([
    'aria-label',
    'columns',
    'hideFooter',
    'initialState',
    'loading',
    'localeText',
    'pageSizeOptions',
    'rowSelection',
    'rows',
    'slotProps',
    'slots',
    'sx',
  ]);
  expect(first.loading).toBe(false);
  expect(first.hideFooter).toBe(false);
  expect(first.localeText).toEqual({});
  expect(Object.keys(first.slots!).sort()).toEqual(['noResultsOverlay', 'noRowsOverlay']);
  expect(first.slotProps).toEqual({
    loadingOverlay: { variant: 'linear-progress', noRowsVariant: 'skeleton' },
  });
  rerender(<RecordGrid rows={rows} columns={columns} label="Updated records" />);
  expect(captured.props!.initialState).toBe(first.initialState);
  expect(captured.props!.pageSizeOptions).toBe(first.pageSizeOptions);
  const visibility = { title: false };
  rerender(
    <RecordGrid rows={rows} columns={columns} label="Records" initialVisibility={visibility} />,
  );
  expect(captured.props!.initialState).toEqual({
    pagination: { paginationModel: { page: 0, pageSize: 20 } },
    columns: { columnVisibilityModel: visibility },
  });
});
