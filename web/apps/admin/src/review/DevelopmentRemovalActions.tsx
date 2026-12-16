import { useState } from 'react';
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
import {
  safetyActions,
  validSafetyCommand,
  type SafetyAction,
  type SafetyInput,
} from '@doji/portal-data/safety-command';
import type { SafetyRecord } from '@doji/portal-data/safety-record';
import type { EmployeeOperator } from '@doji/portal-data/employee';
import type { useSafetyCommand } from '../connected/useSafetyCommand';
import { ReviewMenu } from './DevelopmentReviewParts';

export function removalChoices(item: SafetyRecord, actor: EmployeeOperator): SafetyAction[] {
  if (
    !item.canWrite ||
    !actor.capabilities.moderation_write ||
    item.assignedTo !== actor.user_id ||
    (item.queue === 'restricted_safety' && !actor.capabilities.legal_read)
  )
    return [];
  if (item.closedAt) return ['reopen'];
  const escalation: SafetyAction[] = item.ownershipEnabled && !item.escalatedAt ? ['escalate'] : [];
  if (item.state === 'needs_information' && item.repliesEnabled) return escalation;
  if (item.state === 'needs_information' || item.state === 'received')
    return ['reviewing', ...escalation];
  return [
    'needs_information',
    ...(item.reportId ? ['removed' as const] : []),
    'not_actionable',
    ...escalation,
  ];
}
const label = (action: SafetyAction, item: SafetyRecord) =>
  action === 'reviewing' && item.state === 'needs_information'
    ? 'Resume review'
    : action === 'not_actionable'
      ? 'Close without removal'
      : safetyActions[action];
export function DevelopmentRemovalActions({
  item,
  actor,
  command,
  refresh,
  disabled,
  identify,
}: {
  item: SafetyRecord;
  actor: EmployeeOperator;
  command: ReturnType<typeof useSafetyCommand>;
  refresh(): Promise<SafetyRecord | undefined>;
  disabled: boolean;
  identify?: () => void;
}) {
  const [draft, setDraft] = useState<{ revision: number; input: SafetyInput } | null>(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [validationAttempted, setValidationAttempted] = useState(false);
  const locked = disabled || command.busy || command.blocked || command.uncertain || checking;
  const stale = !!draft && draft.revision !== item.revision;
  const choices = removalChoices(item, actor);
  const preparedInput = draft
    ? (Object.fromEntries(
        Object.entries(draft.input).map(([key, value]) => [key, value.trim()]),
      ) as SafetyInput)
    : null;
  const valid =
    !!draft &&
    !!preparedInput &&
    validSafetyCommand({
      p_id: item.id,
      p_revision: draft.revision,
      p_command_id: item.id,
      p_input: preparedInput,
    });
  function choose(action: SafetyAction) {
    command.refreshed(item);
    setError('');
    setValidationAttempted(false);
    setDraft({
      revision: item.revision,
      input: {
        action,
        note: '',
        ...(action === 'escalate' ? {} : { message: '' }),
        ...(action === 'removed'
          ? {
              access_review: '',
              ...(item.request.detail === 'nonconsensual_intimate_images'
                ? { copies_review: '' }
                : {}),
            }
          : {}),
      },
    });
  }
  function field(
    key: 'note' | 'message' | 'access_review' | 'copies_review',
    title: string,
    hint: string,
  ) {
    const min = key === 'access_review' || key === 'copies_review' ? 20 : 10;
    const invalid = validationAttempted && [...(draft?.input[key] ?? '').trim()].length < min;
    return (
      <TextField
        fullWidth
        required
        multiline
        minRows={3}
        label={title}
        value={draft?.input[key] ?? ''}
        disabled={locked || stale}
        error={invalid}
        helperText={invalid ? `Enter at least ${min} characters.` : hint}
        slotProps={{ htmlInput: { maxLength: 2000 } }}
        onChange={(e) =>
          setDraft((v) => v && { ...v, input: { ...v.input, [key]: e.target.value } })
        }
      />
    );
  }
  async function submit() {
    if (!draft || !preparedInput || locked || stale) return;
    setValidationAttempted(true);
    const input = preparedInput;
    if (
      !validSafetyCommand({
        p_id: item.id,
        p_revision: draft.revision,
        p_command_id: item.id,
        p_input: input,
      })
    ) {
      setError('Complete the highlighted fields.');
      return;
    }
    setChecking(true);
    setError('');
    try {
      const fresh = await refresh();
      if (
        !fresh ||
        fresh.revision !== draft.revision ||
        !removalChoices(fresh, actor).includes(input.action)
      ) {
        setError('The record changed. Cancel and review its current details.');
        return;
      }
      if (await command.submit(fresh, input)) setDraft(null);
    } finally {
      setChecking(false);
    }
  }
  return (
    <>
      <ReviewMenu
        disabled={locked}
        choices={[
          ...(identify ? [{ value: 'identify', label: 'Identify reported content' }] : []),
          ...choices.map((action) => ({ value: action, label: label(action, item) })),
        ]}
        choose={(action) => (action === 'identify' ? identify?.() : choose(action as SafetyAction))}
      />
      <Dialog
        open={!!draft}
        fullWidth
        maxWidth="sm"
        aria-labelledby="removal-action-title"
        onClose={() => {
          if (!command.busy && !command.uncertain && !checking) setDraft(null);
        }}
      >
        <DialogTitle id="removal-action-title">
          {draft && label(draft.input.action, item)}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {draft?.input.action === 'reviewing' && (
              <Typography>
                {item.state === 'needs_information'
                  ? 'Record what changed or what information was received before resuming review.'
                  : 'Record the initial review context.'}
              </Typography>
            )}
            {draft?.input.action === 'removed' && (
              <Alert severity="warning">
                This records a verified removal; it does not remove content. The linked moderation
                decision and access checks must already be complete.
              </Alert>
            )}
            {draft?.input.action === 'escalate' && (
              <Alert severity="warning">
                Marks this request urgent and records your reason. The owner, access and deadline
                stay unchanged. A pending requester response still blocks ordinary decisions.
              </Alert>
            )}
            {field(
              'note',
              draft?.input.action === 'escalate' ? 'Escalation reason' : 'Internal review note',
              '10–2,000 characters. Authorized employees only.',
            )}
            {draft?.input.action !== 'reviewing' &&
              draft?.input.action !== 'escalate' &&
              field(
                'message',
                draft?.input.action === 'needs_information'
                  ? 'Information requested'
                  : 'Response to requester',
                '10–2,000 characters. Shown on the request receipt; no email is sent.',
              )}
            {draft?.input.action === 'removed' &&
              field('access_review', 'Access revocation verification', '20–2,000 characters.')}
            {draft?.input.copies_review !== undefined &&
              field('copies_review', 'Identical-copy review', '20–2,000 characters.')}
            {(error || stale) && (
              <Alert severity="warning">
                {error || 'The record changed. Cancel and review current details.'}
              </Alert>
            )}
            {command.message && (
              <Alert severity={command.blocked || command.uncertain ? 'warning' : 'info'}>
                {command.message}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            disabled={command.busy || command.uncertain || checking}
            onClick={() => setDraft(null)}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            loading={command.busy || checking}
            disabled={
              command.busy ||
              checking ||
              command.blocked ||
              (!command.uncertain && (disabled || stale || !valid))
            }
            onClick={() =>
              command.uncertain && draft
                ? void command.submit().then((ok) => {
                    if (ok) setDraft(null);
                  })
                : void submit()
            }
          >
            {command.uncertain
              ? 'Retry identical action'
              : draft && label(draft.input.action, item)}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
