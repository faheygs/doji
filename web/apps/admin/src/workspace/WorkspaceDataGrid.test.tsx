import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { WorkspaceDataGrid } from './WorkspaceDataGrid';

const columns = [{ field: 'title', headerName: 'Title', flex: 1 }];
const props = {
  columns,
  rows: [],
  emptyTitle: 'No open reports',
  emptyDescription: 'New reports appear here.',
};

it('uses skeleton loading before any rows and never announces an empty result while pending', () => {
  const view = render(<WorkspaceDataGrid {...props} loading />);
  expect(screen.getByRole('grid').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true');
  expect(screen.queryByText('No open reports')).not.toBeInTheDocument();
  expect(view.container.querySelector('.MuiDataGrid-skeletonLoadingOverlay')).toBeInTheDocument();
  view.rerender(<WorkspaceDataGrid {...props} />);
  expect(screen.getByRole('status')).toHaveTextContent('No open reports');
  expect(screen.queryByText('No rows')).not.toBeInTheDocument();
});

it('keeps existing rows visible with the native linear progress during refresh', () => {
  render(<WorkspaceDataGrid {...props} rows={[{ id: 1, title: 'Current report' }]} loading />);
  expect(screen.getByRole('gridcell', { name: 'Current report' })).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
});

it('distinguishes a server-filtered result and clears the actual filter', () => {
  const clear = vi.fn();
  render(<WorkspaceDataGrid {...props} filtered onClearFilters={clear} />);
  expect(screen.getByRole('status')).toHaveTextContent('No matching records');
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(clear).toHaveBeenCalledOnce();
});

it('uses the native no-results slot and clears MUI column filters', async () => {
  render(
    <WorkspaceDataGrid
      {...props}
      rows={[{ id: 1, title: 'A report' }]}
      initialState={{
        filter: {
          filterModel: { items: [{ field: 'title', operator: 'contains', value: 'missing' }] },
        },
      }}
    />,
  );
  expect(await screen.findByText('No matching records')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(await screen.findByRole('gridcell', { name: 'A report' })).toBeInTheDocument();
});

it('keeps unavailable and error reads distinct from empty results, including cached rows', () => {
  const retry = vi.fn();
  const view = render(
    <WorkspaceDataGrid
      {...props}
      rows={[{ id: 1, title: 'Cached' }]}
      error="Read failed."
      onRetry={retry}
      filtered
    />,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Read failed.');
  expect(screen.queryByText('Cached')).not.toBeInTheDocument();
  expect(screen.queryByText('No matching records')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(retry).toHaveBeenCalledOnce();
  view.rerender(<WorkspaceDataGrid {...props} unavailable="Permission required." />);
  expect(screen.getByRole('status')).toHaveTextContent('Permission required.');
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
});

it('identifies a paused connection instead of falsely reporting an empty table', () => {
  render(<WorkspaceDataGrid {...props} loading paused />);
  expect(screen.getByRole('status')).toHaveTextContent('Connection paused');
  expect(screen.queryByText('No open reports')).not.toBeInTheDocument();
});
