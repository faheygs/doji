import { Alert, MenuItem, Stack, TextField } from '@mui/material';
import { policies } from '@doji/portal-data/moderation-command';
import type { WorkRecord } from './model';
import { type ReportDraft } from './report-model';
import { ReportFollowUp } from './ReportFollowUp';

export function ReportFields({
  record,
  draft,
  change,
  errors,
  disabled,
}: {
  record: WorkRecord;
  draft: ReportDraft;
  change: (draft: ReportDraft) => void;
  errors: Partial<Record<keyof ReportDraft | 'case', string>>;
  disabled: boolean;
}) {
  const c = record.report!;
  const set = (key: keyof ReportDraft, value: string) =>
    change({ ...draft, [key]: value, ...(key === 'account' ? { days: '' } : {}) });
  const select = (key: keyof ReportDraft, label: string, values: [string, string][]) => (
    <TextField
      select
      required
      fullWidth
      label={label}
      value={draft[key]}
      disabled={disabled}
      error={!!errors[key]}
      helperText={errors[key]}
      onChange={(e) => set(key, e.target.value)}
    >
      <MenuItem value="">Choose an option</MenuItem>
      {values.map(([value, text]) => (
        <MenuItem key={value} value={value}>
          {text}
        </MenuItem>
      ))}
    </TextField>
  );
  const text = (key: keyof ReportDraft, label: string, help?: string) => (
    <TextField
      required
      fullWidth
      multiline
      minRows={3}
      label={label}
      value={draft[key]}
      disabled={disabled}
      error={!!errors[key]}
      helperText={errors[key] || help}
      slotProps={{ htmlInput: { maxLength: 1000 }, formHelperText: { disabled: false } }}
      onChange={(e) => set(key, e.target.value)}
    />
  );
  const classified = ['remove', 'escalate', 'urgent_escalate'].includes(draft.action);
  const communicates = [
    'information',
    'remove',
    'no_violation',
    'escalate',
    'urgent_escalate',
    'verified_removal',
    'not_actionable',
  ].includes(draft.action);
  return (
    <Stack spacing={2.5}>
      {classified && (
        <>
          {select(
            'policy',
            draft.action === 'remove' ? 'Policy finding' : 'Suspected policy violation',
            policies.map((p) => [p, p.replaceAll('_', ' ')]),
          )}
          {select(
            'severity',
            'Severity',
            draft.action === 'urgent_escalate'
              ? [['level_3', 'Level 3 — Emergency or apparently illegal']]
              : c.restricted || draft.action === 'escalate'
                ? [
                    ['level_2', 'Level 2 — Serious violation'],
                    ['level_3', 'Level 3 — Emergency or apparently illegal'],
                  ]
                : [
                    ['level_1', 'Level 1 — Ordinary violation'],
                    ['level_2', 'Level 2 — Serious violation'],
                  ],
          )}
          {c.restricted && draft.action === 'remove' && (
            <>
              {select('account', 'Account consequence', [
                ['warning', 'Warning — keep account active'],
                ['temporary_restriction', 'Temporary participation restriction'],
                ['permanent_ban', 'Permanent suspension — retain records'],
              ])}
              {draft.account === 'temporary_restriction' &&
                select(
                  'days',
                  'Restriction duration',
                  [1, 3, 7, 30].map((n) => [String(n), `${n} day${n === 1 ? '' : 's'}`]),
                )}
            </>
          )}
        </>
      )}
      {draft.action !== 'information' &&
        text(
          'reason',
          draft.action === 'resume'
            ? 'Response received'
            : draft.action === 'workflow_escalate'
              ? 'Escalation reason'
              : 'Decision reason',
          draft.action === 'resume'
            ? 'Record the received information and its source. This resumes review; it does not decide the report.'
            : '10–1,000 characters. Not shared with members.',
        )}
      {communicates &&
        text(
          'notice',
          draft.action === 'information'
            ? 'Information requested'
            : record.type === 'Removal request'
              ? 'Response for requester'
              : 'Member notice',
          draft.action === 'information'
            ? 'Ask the requester for the specific missing information. Do not include private evidence.'
            : record.type === 'Removal request'
              ? 'Shown on the request receipt; no email is sent.'
              : '10–1,000 characters. Do not identify the reporter or include private evidence.',
        )}
      {draft.action === 'information' && (
        <ReportFollowUp
          value={draft.followUp}
          disabled={disabled}
          change={(value) => set('followUp', value)}
        />
      )}
      {draft.action === 'verified_removal' && (
        <>
          {text(
            'access',
            'Access revocation verification',
            '20–1,000 characters. Verify access, not just a deleted database row.',
          )}
          {text(
            'copies',
            'Identical-copy review',
            '20–1,000 characters. Record the search scope and results.',
          )}
        </>
      )}
      {['reopen', 'reclose'].includes(draft.action) && (
        <Alert severity="info">
          Review status only. Existing enforcement stays in place; reversal requires the separate
          appeal process.
        </Alert>
      )}
      {['escalate', 'urgent_escalate'].includes(draft.action) && (
        <Alert severity="warning">
          Quarantine hides this target pending restricted review. It is not a final violation
          finding.
          {draft.action === 'urgent_escalate' &&
            ' Document why immediate protection is necessary. The information request remains open and ordinary decisions stay blocked.'}
        </Alert>
      )}
    </Stack>
  );
}
