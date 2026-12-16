import { useState } from 'react';
import { Button, IconButton, MenuItem, Stack, TextField, Tooltip } from '@mui/material';
import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';
import type { SafetyRecord } from '@doji/portal-data/safety-record';
import type { EmployeeOperator } from '@doji/portal-data/employee';
import type { useSafetyCommand } from '../connected/useSafetyCommand';
import { Person } from '../workspace/RecordPrimitives';
import { ReviewField } from './DevelopmentReviewParts';

export function DevelopmentRemovalOwner({
  item,
  actor,
  command,
  disabled,
}: {
  item: SafetyRecord;
  actor: EmployeeOperator;
  command: ReturnType<typeof useSafetyCommand>;
  disabled: boolean;
}) {
  const [selected, setSelected] = useState('');
  const [error, setError] = useState(false);
  const mayClaim =
    !item.assignedTo &&
    !item.closedAt &&
    item.canWrite &&
    actor.capabilities.moderation_write &&
    (item.queue !== 'restricted_safety' || actor.capabilities.legal_read);
  if (item.assignedTo || !mayClaim)
    return (
      <ReviewField label="Owner">
        {item.assignedTo === actor.user_id ? (
          <Person name={actor.display_name} />
        ) : item.assignedTo ? (
          'Assigned to another employee'
        ) : (
          'Unassigned'
        )}
      </ReviewField>
    );
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'flex-start' }}>
        <TextField
          select
          fullWidth
          size="small"
          label="Owner"
          value={selected}
          disabled={disabled}
          error={error}
          helperText={error ? 'Select an assignee before assigning.' : undefined}
          onChange={(e) => {
            setSelected(e.target.value);
            setError(false);
          }}
        >
          <MenuItem value="">Unassigned</MenuItem>
          <MenuItem value={actor.user_id}>{actor.display_name}</MenuItem>
        </TextField>
        <Tooltip title="Assign to me">
          <span>
            <IconButton
              aria-label="Assign to me"
              disabled={disabled}
              onClick={() => {
                setSelected(actor.user_id);
                setError(false);
              }}
            >
              <PersonAddAlt1Outlined />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      <Button
        variant="contained"
        disabled={disabled}
        loading={command.busy}
        onClick={() => {
          if (selected !== actor.user_id) {
            setError(true);
            return;
          }
          void command.submit(item, {
            action: 'claim',
            note: 'Self-assigned for removal request review.',
          });
        }}
      >
        Assign
      </Button>
    </Stack>
  );
}
