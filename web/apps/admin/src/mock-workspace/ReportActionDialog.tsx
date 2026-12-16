import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import {
  applyReportAction,
  reportActionLabels,
  reportErrors,
  type ReportDraft,
} from './report-model';
import { ReportFields } from './ReportFields';
import type { WorkRecord } from './model';
import { useMock } from './state';

export function ReportActionDialog({
  record,
  close,
  completed,
}: {
  record: WorkRecord;
  close: () => void;
  completed: () => void;
}) {
  const { viewer, persona, updateRecord, setNotice, reportDrafts, setReportDrafts } = useMock();
  const key = persona + ':' + record.id;
  const { draft, revision } = reportDrafts[key]!;
  const [attempted, setAttempted] = useState(false);
  const [failure, setFailure] = useState('');
  const stale = revision !== record.report!.revision;
  const errors = reportErrors(record, draft, viewer.name, viewer.admin);
  const label =
    draft.action === 'no_violation' ? 'Close without action' : reportActionLabels[draft.action];
  const change = (next: ReportDraft) =>
    setReportDrafts((all) => ({ ...all, [key]: { revision, draft: next } }));
  const discard = () => {
    setReportDrafts((all) => {
      const next = { ...all };
      delete next[key];
      return next;
    });
    close();
  };
  const submit = () => {
    setAttempted(true);
    if (Object.keys(errors).length || stale) return;
    const next = applyReportAction(
      record,
      draft,
      viewer.name,
      viewer.admin,
      revision,
      new Date().toISOString(),
    );
    if (next === record) {
      setFailure('The record or your access changed. Nothing was applied. Your input is retained.');
      return;
    }
    updateRecord(next);
    discard();
    completed();
    setNotice('Outcome recorded in the mock. No live action taken.');
  };
  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="sm"
      scroll="paper"
      aria-labelledby="report-action-title"
      aria-describedby="report-action-effect"
    >
      <DialogTitle id="report-action-title">{label}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5}>
          <Typography variant="body2" color="text.secondary">
            {record.id} · {record.report!.target.kind} {record.report!.target.id}
          </Typography>
          <Typography id="report-action-effect">
            {draft.action === 'workflow_escalate'
              ? 'Flag this record for attention. The owner, access and content visibility stay unchanged.'
              : draft.action === 'remove'
                ? 'Remove only the reported target. Evidence and activity are retained. Any selected account consequence will also apply.'
                : ['escalate', 'urgent_escalate'].includes(draft.action)
                  ? 'Temporarily hide this target for restricted safety review. No final violation or account penalty is applied.'
                  : draft.action === 'no_violation'
                    ? 'Close this report without a violation finding or account penalty. Quarantined content will become visible again.'
                    : draft.action === 'information'
                      ? 'Record the information request and pause ordinary review actions until a response is recorded.'
                      : draft.action === 'resume'
                        ? 'Record the received information and resume review. This does not decide the report.'
                        : ['reopen', 'reclose'].includes(draft.action)
                          ? 'Change review status only. Existing content and account enforcement stay unchanged.'
                          : 'Record this outcome and its supporting details.'}
          </Typography>
          {stale && (
            <Alert severity="warning">
              This record changed after you began editing. Your input is retained; cancel and reopen
              the action to review the current record.
            </Alert>
          )}
          <ReportFields
            record={record}
            draft={draft}
            change={change}
            errors={attempted ? errors : {}}
            disabled={stale || record.owner !== viewer.name}
          />
          {attempted && errors.case && <Alert severity="warning">{errors.case}</Alert>}
          {failure && <Alert severity="error">{failure}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button variant="outlined" onClick={discard}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={stale || record.owner !== viewer.name}
          color={
            ['remove', 'escalate', 'urgent_escalate'].includes(draft.action) ? 'error' : 'primary'
          }
          onClick={submit}
        >
          {label}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
