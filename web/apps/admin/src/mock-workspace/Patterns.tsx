import { Chip, MenuItem, TextField } from '@mui/material';
import { Person } from '../workspace/RecordPrimitives';
export { Person, Heading, Section } from '../workspace/RecordPrimitives';
import { ownersFor, type WorkRecord } from './model';

export function RecordStatus({ record }: { record: WorkRecord }) {
  return (
    <Chip
      size="small"
      variant="outlined"
      label={record.status}
      color={record.status === 'Resolved' ? 'success' : 'default'}
    />
  );
}
export function OwnerSelect({
  record,
  onChange,
}: {
  record: WorkRecord;
  onChange: (owner: string) => void;
}) {
  return (
    <TextField
      select
      label="Owner"
      size="small"
      fullWidth
      value={record.owner ?? ''}
      disabled={record.status === 'Resolved'}
      slotProps={{
        inputLabel: { shrink: true },
        select: {
          displayEmpty: true,
          renderValue: (value) =>
            value ? <Person name={String(value)} size={24} /> : 'Unassigned',
        },
      }}
      onChange={(event) => onChange(event.target.value)}
      sx={{ minWidth: 190 }}
    >
      {!record.owner && (
        <MenuItem value="" disabled>
          Unassigned
        </MenuItem>
      )}
      {ownersFor(record.area).map((name) => (
        <MenuItem key={name} value={name}>
          <Person name={name} size={24} />
        </MenuItem>
      ))}
    </TextField>
  );
}
