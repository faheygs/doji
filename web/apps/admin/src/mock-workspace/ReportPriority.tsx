import { useState } from 'react';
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
import { applyReportAction, blankReportDraft, reportErrors } from './report-model';
import type { WorkRecord } from './model';
import { useMock } from './state';

export function ReportPriority({ record }: { record: WorkRecord }) {
  const { viewer, updateRecord } = useMock();
  const [draft, setDraft] = useState({
    ...blankReportDraft(),
    action: 'priority' as const,
    priority: record.priority,
  });
  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(record.report!.revision);
  const [attempted, setAttempted] = useState(false);
  const [failure, setFailure] = useState('');
  const errors = reportErrors(record, draft, viewer.name, viewer.admin);
  return (
    <>
      <Button
        disabled={record.owner !== viewer.name || record.status === 'Resolved'}
        onClick={() => {
          setDraft({ ...blankReportDraft(), action: 'priority', priority: record.priority });
          setRevision(record.report!.revision);
          setAttempted(false);
          setFailure('');
          setOpen(true);
        }}
      >
        Change priority
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="report-priority-title"
      >
        <DialogTitle id="report-priority-title">Change priority</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              required
              select
              label="Priority"
              value={draft.priority}
              onChange={(e) =>
                setDraft({ ...draft, priority: e.target.value as WorkRecord['priority'] })
              }
            >
              {['Standard', 'High', 'Urgent'].map((p) => (
                <MenuItem key={p} value={p}>
                  {p}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              required
              multiline
              minRows={3}
              label="Priority reason"
              value={draft.reason}
              error={attempted && !!errors.reason}
              onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
              helperText={
                (attempted && errors.reason) ||
                '10–1,000 characters. Changing priority does not reset deadlines.'
              }
              slotProps={{ htmlInput: { maxLength: 1000 } }}
            />
            {attempted && errors.case && <Alert severity="warning">{errors.case}</Alert>}
            {failure && <Alert severity="error">{failure}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button variant="outlined" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={draft.priority === record.priority}
            onClick={() => {
              setAttempted(true);
              if (Object.keys(errors).length) return;
              const next = applyReportAction(
                record,
                draft,
                viewer.name,
                viewer.admin,
                revision,
                new Date().toISOString(),
              );
              if (next === record) {
                setFailure(
                  'The record changed. Nothing was saved. Cancel and reopen to review its current priority.',
                );
                return;
              }
              updateRecord(next);
              setOpen(false);
            }}
          >
            Save priority
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
