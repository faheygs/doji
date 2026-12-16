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
import { invalidatePortalAreas } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { validModerationInput } from '@doji/portal-data/moderation-command';
import {
  caseFingerprint,
  draftCommand,
  initialDraft,
  ModerationFields,
} from '../connected/ModerationFields';
import { reportConversationClient, pendingReportRequest } from './report-conversation-client';
import type { useModerationCommand } from '../connected/useModerationCommand';

export function ReportDecisionDialog({
  controller,
  item,
  action,
  label,
  allowed,
  refreshing,
  close,
  refresh,
  recovery,
}: {
  controller: EmployeeSessionController;
  item: ModerationRecord;
  action: string;
  label: string;
  allowed: boolean;
  refreshing: boolean;
  close(): void;
  refresh(): Promise<unknown>;
  recovery?: ReturnType<typeof useModerationCommand> | undefined;
}) {
  const state = controller.getSnapshot();
  const session = state.session!;
  const pending = pendingReportRequest(controller);
  const own =
    pending?.kind === 'decision' && pending.reportId === item.report.id
      ? pending.decision
      : undefined;
  const [draft, setDraft] = useState(() => ({
    ...initialDraft(item),
    action,
    ...(own
      ? {
          action: own.action,
          reason: own.reason ?? '',
          notice: own.notice ?? '',
          policy: own.policy ?? '',
          severity: own.severity ?? '',
          priority: own.priority ?? '',
          account: own.account ?? '',
          days: own.days ? String(own.days) : '',
        }
      : {}),
  }));
  const [busy, setBusy] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [message, setMessage] = useState('');
  const stale = draft.fingerprint !== caseFingerprint(item);
  const input = own ?? draftCommand(item, draft);
  const durable = input.kind === 'decision' ? recovery : undefined;
  const retry = !!own || !!durable?.uncertain;
  const valid = validModerationInput({ ...input, key: '00000000-0000-4000-8000-000000000001' });
  const disabled =
    busy ||
    retry ||
    stale ||
    !allowed ||
    refreshing ||
    rejected ||
    !!durable?.busy ||
    !!durable?.blocked;
  async function submit() {
    if (busy || durable?.busy || (!retry && (disabled || !valid))) return;
    if (durable) {
      if (await durable.submit(durable.uncertain ? undefined : input)) close();
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const { key: _key, ...command } = { ...input, key: own?.key };
      void _key;
      await reportConversationClient(controller).decide(command);
      if (controller.getSnapshot().session !== session) return;
      await invalidatePortalAreas(state.cache!, session, ['work', 'safety', 'audit']).catch(
        () => {},
      );
      if (controller.getSnapshot().session === session) close();
    } catch {
      if (controller.getSnapshot().session !== session) return;
      const uncertain = !!pendingReportRequest(controller);
      setRejected(!uncertain);
      setMessage(
        uncertain
          ? 'Outcome unconfirmed. Retry only this same action.'
          : 'Action was not accepted. Refresh the record before continuing.',
      );
    } finally {
      if (controller.getSnapshot().session === session) setBusy(false);
    }
  }
  const destructive = ['remove_content', 'remove_profile_photo', 'escalate_restricted'].includes(
    action,
  );
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={() => {
        if (!busy && !retry && !durable?.busy) close();
      }}
      aria-labelledby="decision-title"
    >
      <DialogTitle id="decision-title">{label}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          <Typography>Report · {item.report.reference ?? item.report.id}</Typography>
          {action === 'escalate_restricted' && (
            <Alert severity="warning">
              This hides the reported content and moves it to restricted safety review. It is
              separate from escalating a review for attention.
            </Alert>
          )}
          {['reopen', 'reclose'].includes(action) && (
            <Alert severity="info">
              This changes the review state, not the existing enforcement.
            </Alert>
          )}
          <ModerationFields
            item={item}
            draft={draft}
            change={setDraft}
            disabled={disabled}
            showAction={false}
          />
          {stale && !own && (
            <Alert severity="warning">
              This record changed while you were editing. Cancel and review the current record
              before choosing an action.
            </Alert>
          )}
          {message && <Alert severity="warning">{message}</Alert>}
          {durable?.message && <Alert severity="warning">{durable.message}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        {rejected && (
          <Button
            variant="outlined"
            disabled={refreshing || busy}
            onClick={() =>
              void refresh()
                .then(() => close())
                .catch(() => setMessage('Record refresh failed. Your action was not resubmitted.'))
            }
          >
            Refresh record
          </Button>
        )}
        <Button variant="outlined" disabled={busy || retry || durable?.busy} onClick={close}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={destructive ? 'error' : 'primary'}
          disabled={busy || durable?.busy || (!retry && (disabled || !valid))}
          onClick={() => void submit()}
        >
          {busy || durable?.busy ? 'Submitting…' : retry ? 'Retry same action' : label}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
