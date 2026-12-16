import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Menu,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { validModerationInput } from '@doji/portal-data/moderation-command';
import { useModerationCommand } from '../connected/useModerationCommand';
import { ModerationAssignment } from './ModerationAssignment';
import { caseFingerprint } from '../connected/ModerationFields';

export function AppealActions({
  controller,
  item,
  refreshing,
  refresh,
}: {
  controller: EmployeeSessionController;
  item: ModerationRecord;
  refreshing: boolean;
  refresh(): Promise<ModerationRecord | undefined>;
}) {
  const command = useModerationCommand(controller, 'appeal:' + item.appeal!.id);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState<{
    action: 'uphold' | 'reverse';
    reason: string;
    fingerprint: string;
  } | null>(null);
  const [override, setOverride] = useState(false);
  const [ownershipBusy, setOwnershipBusy] = useState(false);
  const appeal = item.appeal!,
    actor = controller.getSnapshot().operator!;
  const writable =
    actor.capabilities.moderation_write === true &&
    (!item.restricted ||
      (actor.capabilities.legal_read === true && actor.capabilities.restricted_review === true));
  const eligible =
    writable &&
    appeal.appeal.status === 'pending' &&
    appeal.canReview &&
    item.owner?.can_decide === true &&
    item.owner.assigned_to === actor.user_id;
  const locked =
    command.busy || command.uncertain || command.blocked || refreshing || ownershipBusy;
  const stale = !!draft && draft.fingerprint !== caseFingerprint(item);
  const input = draft
    ? {
        kind: 'appeal' as const,
        id: appeal.id,
        action: draft.action,
        reason: draft.reason.trim(),
        decisionId: appeal.original.id,
        restricted: item.restricted,
      }
    : null;
  const valid = !!input && validModerationInput({ ...input, key: appeal.id });
  async function submit(retry = false) {
    if (
      retry
        ? command.busy || !writable
        : !eligible || locked || stale || !valid || (appeal.overrideRequired && !override)
    )
      return;
    if (await command.submit(retry ? undefined : input!)) {
      setDraft(null);
      setOverride(false);
    }
  }
  return (
    <Stack spacing={1.5}>
      {command.message && (
        <Alert severity={command.uncertain || command.blocked ? 'warning' : 'info'}>
          {command.message}
        </Alert>
      )}
      {command.uncertain && (
        <Button
          variant="contained"
          disabled={command.busy || refreshing || !writable}
          onClick={() => void submit(true)}
        >
          Retry same action
        </Button>
      )}
      {command.blocked && (
        <Button
          variant="outlined"
          disabled={refreshing || command.busy}
          onClick={async () => {
            const next = await refresh();
            if (next && command.refreshed()) setDraft(null);
          }}
        >
          Refresh appeal
        </Button>
      )}
      {writable && appeal.appeal.status === 'pending' && (
        <ModerationAssignment
          controller={controller}
          kind="appeal"
          id={appeal.id}
          disabled={command.busy || command.uncertain || command.blocked || refreshing || !!draft}
          onBusy={setOwnershipBusy}
        />
      )}
      {item.owner?.assigned_to && appeal.appeal.status === 'pending' && (
        <>
          <Button
            variant="contained"
            endIcon={<KeyboardArrowDown />}
            disabled={!eligible || locked}
            aria-haspopup="menu"
            aria-expanded={!!anchor}
            aria-controls={anchor ? 'appeal-actions' : undefined}
            onClick={(event) => setAnchor(event.currentTarget)}
          >
            Actions
          </Button>
          <Menu
            id="appeal-actions"
            anchorEl={anchor}
            open={!!anchor}
            onClose={() => setAnchor(null)}
          >
            {(['uphold', 'reverse'] as const).map((action) => (
              <MenuItem
                key={action}
                onClick={() => {
                  setAnchor(null);
                  setOverride(false);
                  setDraft({ action, reason: '', fingerprint: caseFingerprint(item) });
                }}
              >
                {action === 'uphold' ? 'Uphold original decision' : 'Reverse original decision'}
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
      <Dialog
        open={!!draft && !command.uncertain}
        fullWidth
        maxWidth="sm"
        aria-labelledby="appeal-decision-title"
        onClose={() => {
          if (!command.busy) setDraft(null);
        }}
      >
        <DialogTitle id="appeal-decision-title">
          {draft?.action === 'uphold' ? 'Uphold original decision' : 'Reverse original decision'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Alert severity="info">
              {draft?.action === 'uphold'
                ? 'The original decision stays in effect.'
                : 'This reverses the original decision through the existing audited appeal process.'}
            </Alert>
            <TextField
              label="Review reason"
              required
              fullWidth
              multiline
              minRows={3}
              value={draft?.reason ?? ''}
              disabled={locked || stale || !eligible}
              onChange={(event) =>
                setDraft((value) => value && { ...value, reason: event.target.value })
              }
              helperText="10–1,000 characters. Explain why the original decision is upheld or reversed."
            />
            {appeal.overrideRequired && (
              <FormControlLabel
                control={
                  <Checkbox
                    checked={override}
                    disabled={locked || stale}
                    onChange={(event) => setOverride(event.target.checked)}
                  />
                }
                label="I understand this uses the audited super-admin override of independent review."
              />
            )}
            {stale && (
              <Alert severity="warning">
                The appeal changed. Cancel and review the updated record before deciding.
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" disabled={command.busy} onClick={() => setDraft(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            loading={command.busy}
            disabled={
              !eligible || locked || stale || !valid || (appeal.overrideRequired && !override)
            }
            onClick={() => void submit()}
          >
            Confirm {draft?.action === 'uphold' ? 'uphold' : 'reversal'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
