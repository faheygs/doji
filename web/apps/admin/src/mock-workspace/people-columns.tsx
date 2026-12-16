import { Link as MuiLink } from '@mui/material';
import type { GridColDef } from '@mui/x-data-grid';
import { Link } from './navigation';

export type DirectoryRow = {
  id: string;
  name: string;
  username: string;
  team: string;
  title: string;
  href: string;
};
export const directoryColumns: GridColDef<DirectoryRow>[] = [
  { field: 'name', headerName: 'Employee', rowHeader: true, flex: 1 },
  {
    field: 'username',
    headerName: 'Username',
    flex: 1,
    renderCell: ({ row, tabIndex }) => (
      <MuiLink
        component={Link}
        to={row.href}
        tabIndex={tabIndex}
        aria-label={'View profile for ' + row.name}
      >
        @{row.username}
      </MuiLink>
    ),
  },
  { field: 'team', headerName: 'Team', flex: 1 },
  { field: 'title', headerName: 'Job title', flex: 1 },
];

export type HireRow = {
  id: string;
  name: string;
  status: string;
  start: string;
  zone: string;
  owner: string;
  href: string;
};
export const hireColumns: GridColDef<HireRow>[] = [
  {
    field: 'id',
    headerName: 'Record ID',
    rowHeader: true,
    flex: 1,
    renderCell: ({ row, tabIndex }) => (
      <MuiLink component={Link} to={row.href} tabIndex={tabIndex}>
        {row.id}
      </MuiLink>
    ),
  },
  { field: 'name', headerName: 'Employee', flex: 1 },
  { field: 'status', headerName: 'Status', flex: 1 },
  {
    field: 'start',
    headerName: 'Start date & time',
    flex: 1,
    valueFormatter: (value: string) => value.replace('T', ' · ') || 'Not set',
  },
  { field: 'zone', headerName: 'Time zone', flex: 1 },
  { field: 'owner', headerName: 'Owner', flex: 1 },
];
