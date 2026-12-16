import { Link as MuiLink } from '@mui/material';
import type { GridColDef, GridColumnVisibilityModel } from '@mui/x-data-grid';
import { Link } from './navigation';
import type { WorkRecord } from './model';

type Row = WorkRecord & { href: string };
export const workColumns: GridColDef<Row>[] = [
  {
    field: 'id',
    headerName: 'Record ID',
    rowHeader: true,
    hideable: false,
    flex: 1,
    renderCell: ({ row, tabIndex }) => (
      <MuiLink component={Link} to={row.href} tabIndex={tabIndex}>
        {row.id}
      </MuiLink>
    ),
  },
  { field: 'title', headerName: 'Title', flex: 1 },
  { field: 'type', headerName: 'Type', flex: 1 },
  { field: 'status', headerName: 'Status', flex: 1 },
  { field: 'priority', headerName: 'Priority', flex: 1 },
  {
    field: 'owner',
    headerName: 'Owner',
    flex: 1,
    valueGetter: (_, row) => row.owner ?? 'Unassigned',
  },
  { field: 'due', headerName: 'Target', flex: 1 },
  { field: 'summary', headerName: 'Summary', flex: 1 },
];

export function workColumnVisibility(
  mine: boolean,
  singleType: boolean,
): GridColumnVisibilityModel {
  return { type: !singleType, owner: !mine, summary: false };
}
