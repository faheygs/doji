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
import type { IdeaAction, IdeaRecord } from '@doji/portal-data/idea-record';
import type { EmployeeOperator } from '@doji/portal-data/employee';
import type { useIdeaCommand } from '../connected/useIdeaCommand';
import { ReviewMenu } from './DevelopmentReviewParts';

export const ideaActionLabel = (action: IdeaAction) =>
  action === 'approved' ? 'Accept Doji' : 'Reject Doji';
export function ideaChoices(data: IdeaRecord, actor: EmployeeOperator) {
  if (
    !actor.capabilities.operator_manage ||
    !data.idea.canWrite ||
    data.idea.status !== 'pending' ||
    data.idea.blocked ||
    !data.owner.assignedTo ||
    data.owner.assignedTo !== actor.user_id ||
    !data.owner.canDecide
  )
    return [];
  return data.idea.actions.filter(
    (a) => a === 'rejected' || (a === 'approved' && data.idea.supported),
  );
}
export function DevelopmentIdeaActions({
  data,
  actor,
  command,
  refresh,
  disabled,
}: {
  data: IdeaRecord;
  actor: EmployeeOperator;
  command: ReturnType<typeof useIdeaCommand>;
  refresh(): Promise<IdeaRecord | undefined>;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState<{
    action: IdeaAction;
    version: string;
    revision: number;
    owner: string | null;
    reason: string;
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const choices = ideaChoices(data, actor);
  const locked = disabled || command.busy || command.blocked || command.uncertain || checking;
  const stale =
    !!draft &&
    (draft.version !== data.idea.version ||
      draft.revision !== data.owner.revision ||
      draft.owner !== data.owner.assignedTo);
  const responseLength = draft?.reason.trim().length ?? 0;
  const validResponse = responseLength >= 8 && responseLength <= 1000;
  async function submit() {
    if (!draft || locked || stale || !choices.includes(draft.action)) return;
    if (!validResponse) {
      setError('Enter a response of 8–1,000 characters.');
      return;
    }
    setChecking(true);
    setError('');
    try {
      const fresh = await refresh();
      if (
        !fresh ||
        fresh.idea.version !== draft.version ||
        fresh.owner.revision !== draft.revision ||
        fresh.owner.assignedTo !== draft.owner ||
        !ideaChoices(fresh, actor).includes(draft.action)
      ) {
        setError('This record changed. Cancel and review its current details.');
        return;
      }
      if (
        await command.submit({
          id: data.idea.id,
          action: draft.action,
          reason: draft.reason.trim(),
          version: draft.version,
          revision: draft.revision,
        })
      )
        setDraft(null);
    } catch {
      setError('Could not verify the current record. Your response is saved here; try again.');
    } finally {
      setChecking(false);
    }
  }
  return (
    <>
      <ReviewMenu
        disabled={locked}
        choices={choices.map((a) => ({ value: a, label: ideaActionLabel(a) }))}
        choose={(action) => {
          command.refreshed();
          setError('');
          setDraft({
            action: action as IdeaAction,
            version: data.idea.version,
            revision: data.owner.revision,
            owner: data.owner.assignedTo,
            reason: '',
          });
        }}
      />
      <Dialog
        open={!!draft}
        fullWidth
        maxWidth="sm"
        aria-labelledby="idea-action-title"
        onClose={() => {
          if (!checking && !command.busy && !command.uncertain) setDraft(null);
        }}
      >
        <DialogTitle id="idea-action-title">{draft && ideaActionLabel(draft.action)}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography>{data.idea.reference ?? data.idea.id}</Typography>
            <Typography>This decision is final. The member can submit a new Doji.</Typography>
            {draft?.action === 'approved' && (
              <Typography>
                Acceptance makes this Doji eligible for automatic selection. It does not schedule or
                publish it.
              </Typography>
            )}
            {draft && (
              <TextField
                required
                fullWidth
                multiline
                minRows={3}
                label="Response to member"
                value={draft.reason}
                disabled={locked || stale}
                error={!!error && !validResponse}
                helperText="8–1,000 characters. Visible to the submitting member."
                slotProps={{ htmlInput: { maxLength: 1000 } }}
                onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
              />
            )}
            {(error || stale) && (
              <Alert severity="warning">
                {error || 'The record changed. Cancel and review current details.'}
              </Alert>
            )}
            {command.message && (
              <Alert severity={command.uncertain || command.blocked ? 'warning' : 'success'}>
                {command.message}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            disabled={checking || command.busy || command.uncertain}
            onClick={() => setDraft(null)}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            loading={checking || command.busy}
            disabled={
              command.busy ||
              checking ||
              command.blocked ||
              (!command.uncertain &&
                (disabled || stale || !validResponse || !draft || !choices.includes(draft.action)))
            }
            onClick={() =>
              command.uncertain
                ? void command.submit().then((ok) => ok && setDraft(null))
                : void submit()
            }
          >
            {command.uncertain ? 'Retry identical action' : draft && ideaActionLabel(draft.action)}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
