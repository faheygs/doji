import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useNavigate } from './navigation';
import { recordQueuePath } from './work-view';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { ownersFor, type WorkRecord } from './model';
import { Person } from './Patterns';
import { useMock } from './state';

export function ReportOwnership({
  record,
  assignmentOnly = false,
}: {
  record: WorkRecord;
  assignmentOnly?: boolean;
}) {
  const { viewer, updateRecord } = useMock();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const [revision, setRevision] = useState(record.report!.revision);
  const [failure, setFailure] = useState('');
  const canAssign = viewer.admin || !record.owner;
  const names = record.report?.restricted
    ? ['Gavin Fahey']
    : viewer.admin
      ? ownersFor(record.area)
      : [viewer.name];
  return (
    <>
      {!assignmentOnly && (
        <TextField
          select
          fullWidth
          size="small"
          label="Owner"
          value={record.owner ?? ''}
          disabled={!canAssign}
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: (v) => (v ? <Person name={String(v)} /> : 'Unassigned'),
            },
          }}
          onChange={(e) => {
            if (e.target.value !== record.owner) {
              setTarget(e.target.value);
              setReason('');
              setRevision(record.report!.revision);
              setFailure('');
            }
          }}
        >
          {!record.owner && (
            <MenuItem value="" disabled>
              Unassigned
            </MenuItem>
          )}
          {[...new Set([...names, ...(record.owner ? [record.owner] : [])])].map((name) => (
            <MenuItem value={name} key={name}>
              <Person name={name} />
            </MenuItem>
          ))}
        </TextField>
      )}
      {assignmentOnly && !record.owner && (
        <Button
          variant="contained"
          onClick={() => {
            setTarget(viewer.name);
            setRevision(record.report!.revision);
            setFailure('');
          }}
        >
          Assign to me
        </Button>
      )}
      <Dialog
        open={!!target}
        onClose={() => setTarget('')}
        fullWidth
        maxWidth="sm"
        aria-labelledby="report-owner-title"
      >
        <DialogTitle id="report-owner-title">
          {record.owner ? 'Reassign record' : 'Assign record'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Person name={target} />
            {record.owner && (
              <TextField
                required
                fullWidth
                multiline
                minRows={2}
                label="Reassignment reason"
                value={reason}
                helperText="Required for reassignment. Up to 1,000 characters."
                slotProps={{ htmlInput: { maxLength: 1000 } }}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
            <Alert severity="info">
              {record.owner
                ? 'Existing status, decisions and enforcement stay unchanged.'
                : 'Assignment starts the review. No content or account action is taken.'}
            </Alert>
            {failure && <Alert severity="error">{failure}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button variant="outlined" onClick={() => setTarget('')}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={!!record.owner && !reason.trim()}
            onClick={() => {
              if (!canAssign || !names.includes(target) || !record.report) return;
              if (revision !== record.report.revision) {
                setFailure(
                  'The record changed. Nothing was assigned. Cancel and reopen to review its current owner.',
                );
                return;
              }
              if (record.owner && (!reason.trim() || reason.trim().length > 1000)) return;
              updateRecord({
                ...record,
                owner: target,
                status:
                  !record.owner && record.status === 'Pending review'
                    ? 'In progress'
                    : record.status,
                report: {
                  ...record.report,
                  revision: record.report.revision + 1,
                  events: [
                    {
                      actor: viewer.name,
                      at: new Date().toISOString(),
                      text: `${record.owner ? `Reassigned from ${record.owner} to ${target}` : `Assigned to ${target}`}${reason.trim() ? ' — ' + reason.trim() : ''}`,
                    },
                    ...record.report.events,
                  ],
                },
              });
              if (pathname.includes('/my-work/') && target !== viewer.name)
                navigate(recordQueuePath(record) + '/' + record.id, { replace: true });
              setTarget('');
            }}
          >
            Confirm assignment
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
