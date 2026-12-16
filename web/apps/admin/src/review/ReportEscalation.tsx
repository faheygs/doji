import { useState, type ReactNode } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { invalidatePortalAreas } from '@doji/portal-data';
import type { ReportConversationProps } from '../connected/ReportConversationExtension';
import { pendingReportRequest, reportConversationClient } from './report-conversation-client';
export type EscalationPresentation = {
  canEscalate: boolean;
  escalationLabel: string;
  openEscalation(): void;
  escalationSummary: ReactNode;
};

export function ReportEscalation({
  controller,
  item,
  unavailable,
  escalation,
  onUpdated,
  render,
}: Omit<ReportConversationProps, 'children'> & {
  unavailable: boolean;
  escalation: { reason: string; created_at: string } | null;
  onUpdated(): void;
  render?: (view: EscalationPresentation) => ReactNode;
}) {
  const state = controller.getSnapshot(),
    session = state.session!;
  const pending = pendingReportRequest(controller);
  const own =
    pending?.kind === 'escalation' && pending.reportId === item.report.id ? pending : undefined;
  const [open, setOpen] = useState(!!own),
    [reason, setReason] = useState(own?.question ?? '');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const allowed =
    !unavailable &&
    !pending &&
    item.report.summary.status === 'pending' &&
    item.report.assignedTo === state.operator?.user_id &&
    state.operator.capabilities.moderation_write;
  async function submit() {
    if (busy || (!own && !allowed)) return;
    setBusy(true);
    setError('');
    try {
      await reportConversationClient(controller).request(
        item.report.id,
        own?.question ?? reason.trim(),
        null,
        'escalation',
      );
      if (controller.getSnapshot().session !== session) return;
      setOpen(false);
      setReason('');
      onUpdated();
      await invalidatePortalAreas(state.cache!, session, ['work', 'safety', 'audit']).catch(
        () => {},
      );
    } catch {
      if (controller.getSnapshot().session === session)
        setError(
          pendingReportRequest(controller)
            ? 'Escalation unconfirmed. Retry the same action.'
            : 'Escalation was not accepted. Refresh the record.',
        );
    } finally {
      if (controller.getSnapshot().session === session) setBusy(false);
    }
  }
  const summary = escalation && (
    <Alert severity="warning">
      <Typography sx={{ fontWeight: 700 }}>Escalated for attention</Typography>
      <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {escalation.reason}
      </Typography>
      <Typography variant="caption">{new Date(escalation.created_at).toLocaleString()}</Typography>
    </Alert>
  );
  return (
    <>
      {render ? (
        render({
          canEscalate: !!(allowed || own),
          escalationLabel: own ? 'Retry escalation' : 'Escalate review',
          openEscalation: () => setOpen(true),
          escalationSummary: summary,
        })
      ) : (
        <Stack spacing={2} sx={{ my: 2 }}>
          {summary}
          {(allowed || own) && (
            <Button variant="outlined" sx={{ alignSelf: 'flex-end' }} onClick={() => setOpen(true)}>
              {own ? 'Retry escalation' : 'Escalate review'}
            </Button>
          )}
        </Stack>
      )}
      <Dialog
        open={open}
        aria-labelledby="report-escalation-title"
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle id="report-escalation-title">Escalate review</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography>
              Flag this record for attention. The owner, access and content visibility stay
              unchanged.
            </Typography>
            <TextField
              label="Escalation reason"
              required
              multiline
              minRows={3}
              value={reason}
              disabled={busy || !!own}
              onChange={(e) => setReason(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
            />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" disabled={busy} onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={busy || reason.trim().length < 10 || [...reason.trim()].length > 1000}
            onClick={() => void submit()}
          >
            {busy ? 'Submitting…' : own ? 'Retry same action' : 'Escalate review'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
