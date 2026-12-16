import {
  getGridStringOperators,
  getGridSingleSelectOperators,
  type GridColDef,
} from '@mui/x-data-grid';
import type { ModerationQueueRow } from './moderation-queue';

const stringOperators = getGridStringOperators().filter((operator) => operator.value !== 'isAnyOf');
const selectOperators = getGridSingleSelectOperators().filter(
  (operator) => operator.value !== 'isAnyOf',
);
const labels = {
  pending: 'Pending',
  in_progress: 'In progress',
  information_needed: 'Information needed',
  completed: 'Completed',
};
const columns: GridColDef<ModerationQueueRow>[] = [
  { field: 'reference', headerName: 'Record ID', filterOperators: stringOperators },
  { field: 'subject', headerName: 'Title', filterOperators: stringOperators },
  {
    field: 'kind',
    headerName: 'Type',
    sortable: false,
    filterable: false,
    valueGetter: (_, row) =>
      ({ report: 'Report', appeal: 'Appeal', external_intake: 'Removal request' })[row.kind],
  },
  {
    field: 'status',
    headerName: 'Status',
    type: 'singleSelect',
    filterOperators: selectOperators,
    valueOptions: Object.entries(labels).map(([value, label]) => ({ value, label })),
  },
  {
    field: 'priority',
    headerName: 'Priority',
    type: 'singleSelect',
    filterOperators: selectOperators,
    valueOptions: [
      { value: 'low', label: 'Low' },
      { value: 'normal', label: 'Standard' },
      { value: 'high', label: 'High' },
      { value: 'critical', label: 'Critical' },
    ],
  },
  { field: 'owner_name', headerName: 'Owner', filterOperators: stringOperators },
  {
    field: 'at',
    headerName: 'Received',
    type: 'dateTime',
    filterable: false,
    valueGetter: (_, row) => new Date(row.at),
  },
];
export const moderationQueueColumns = columns.map((column) => ({ flex: 1, minWidth: 150, ...column }));
