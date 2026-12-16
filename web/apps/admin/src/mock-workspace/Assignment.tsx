import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { assignRecord, type WorkRecord } from './model';
import { OwnerSelect, Person } from './Patterns';
import { useMock } from './state';

export function Assignment({ record }: { record: WorkRecord }) {
  const { updateRecord, setNotice } = useMock();
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  return (
    <>
      <OwnerSelect
        record={record}
        onChange={(name) => {
          if (name !== record.owner) {
            setTarget(name);
            setReason('');
          }
        }}
      />
      <Dialog
        open={Boolean(target)}
        onClose={() => setTarget('')}
        fullWidth
        maxWidth="sm"
        aria-labelledby={'assign-' + record.id}
      >
        <DialogTitle id={'assign-' + record.id}>
          {record.owner ? 'Reassign record' : 'Assign record'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Person name={target} />
            <DialogContentText>
              {record.title}.{' '}
              {record.owner
                ? 'Ownership transfers directly; this record cannot return to Unassigned.'
                : 'Review actions become available once this record has an owner.'}
            </DialogContentText>
            {record.owner && (
              <TextField
                autoFocus
                fullWidth
                required
                multiline
                minRows={2}
                label="Reassignment reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setTarget('')}>Cancel</Button>
          <Button
            variant="contained"
            disabled={Boolean(record.owner && !reason.trim())}
            onClick={() => {
              updateRecord(assignRecord(record, target, reason));
              setTarget('');
              setNotice('Assignment updated in this preview only.');
            }}
          >
            Confirm assignment
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
