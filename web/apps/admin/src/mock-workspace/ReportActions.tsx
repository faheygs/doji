import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import type { WorkRecord } from './model';
import { useMock } from './state';
import {
  blankReportDraft,
  reportActions,
  reportActionLabels,
  type ReportAction,
} from './report-model';
import { ReportOwnership } from './ReportOwnership';
import { ReportActionDialog } from './ReportActionDialog';

export function ReportActions({ record, review }: { record: WorkRecord; review: () => void }) {
  const { viewer, persona, reportDrafts, setReportDrafts } = useMock();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [pending, setPending] = useState<ReportAction | null>(null);
  const [editing, setEditing] = useState(false);
  const key = persona + ':' + record.id;
  const stored = reportDrafts[key];
  const actions = reportActions(record);
  const begin = (action: ReportAction) => {
    if (record.owner !== viewer.name || !actions.includes(action)) return;
    setReportDrafts((all) => ({
      ...all,
      [key]: {
        revision: record.report!.revision,
        draft: { ...blankReportDraft(), action },
      },
    }));
    setPending(null);
    setEditing(true);
  };
  if (!record.owner) return <ReportOwnership record={record} assignmentOnly />;
  if (record.owner !== viewer.name)
    return (
      <Typography variant="body2" color="text.secondary">
        Assigned to another reviewer
      </Typography>
    );
  return (
    <>
      <Button
        id="report-actions-button"
        variant="contained"
        endIcon={<KeyboardArrowDown />}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        aria-controls={anchor ? 'report-actions-menu' : undefined}
        disabled={!actions.length}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        Actions
      </Button>
      <Menu
        id="report-actions-menu"
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        slotProps={{ list: { 'aria-labelledby': 'report-actions-button' } }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {actions.map((action) => (
          <MenuItem
            key={action}
            onClick={() => {
              setAnchor(null);
              if (stored?.draft.action === action) setEditing(true);
              else if (
                stored &&
                Object.entries(stored.draft).some(
                  ([field, value]) => !['action', 'priority'].includes(field) && !!value,
                )
              )
                setPending(action);
              else begin(action);
            }}
          >
            {action === 'no_violation' ? 'Close without action' : reportActionLabels[action]}
          </MenuItem>
        ))}
      </Menu>
      {editing && stored && (
        <ReportActionDialog record={record} close={() => setEditing(false)} completed={review} />
      )}
      <Dialog
        open={!!pending}
        onClose={() => setPending(null)}
        aria-labelledby="replace-review-title"
      >
        <DialogTitle id="replace-review-title">Discard unsaved changes?</DialogTitle>
        <DialogContent>
          Your current action has unsaved changes. Switching actions does not change the saved
          record.
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            onClick={() => {
              setPending(null);
              setEditing(true);
            }}
          >
            Keep editing
          </Button>
          <Button variant="contained" onClick={() => pending && begin(pending)}>
            Discard changes
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
