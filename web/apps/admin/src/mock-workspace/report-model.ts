import type { WorkRecord } from './work-record';
import { policies } from '@doji/portal-data/moderation-command';
import type { ReportAction, ReportDraft } from './report-types';
import { validFollowUpDate } from './report-date';
export type { ReportAction, ReportDraft, ReportCase } from './report-types';
export const blankReportDraft = (): ReportDraft => ({
  action: 'no_violation',
  reason: '',
  notice: '',
  policy: '',
  severity: '',
  account: '',
  days: '',
  followUp: '',
  access: '',
  copies: '',
  priority: 'Standard',
});
export const reportActionLabels: Record<ReportAction, string> = {
  start: 'Start review',
  note: 'Add note',
  information: 'Request information',
  resume: 'Record response',
  priority: 'Change priority',
  no_violation: 'No violation found',
  remove: 'Remove reported content',
  escalate: 'Quarantine for restricted safety review',
  urgent_escalate: 'Urgent quarantine for safety review',
  workflow_escalate: 'Escalate review',
  reopen: 'Reopen review',
  reclose: 'Close follow-up review',
  verified_removal: 'Close as verified removal',
  not_actionable: 'Close as not actionable',
};
export function reportActions(record: WorkRecord): ReportAction[] {
  const c = record.report;
  if (!c || !record.owner) return [];
  if (record.status === 'Resolved') return ['reopen'];
  if (record.status === 'Information needed')
    return [
      'workflow_escalate',
      ...(c.followUp ? ['resume' as const] : []),
      ...(c.evidence === 'available' && c.visibility === 'Visible' && !c.decision
        ? ['urgent_escalate' as const]
        : []),
    ];
  if (record.status !== 'In progress') return [];
  if (
    c.decision &&
    ['no_violation', 'remove', 'not_actionable', 'verified_removal'].includes(c.decision.action)
  ) {
    return record.type === 'Removal request' && c.visibility === 'Removed'
      ? ['information', 'verified_removal']
      : ['information', 'reclose'];
  }
  return [
    'workflow_escalate',
    'information',
    ...(record.type === 'Removal request'
      ? ['not_actionable' as const]
      : c.evidence === 'available'
        ? ['no_violation' as const]
        : []),
    ...(c.target.kind !== 'Profile' && c.evidence === 'available' && c.visibility !== 'Removed'
      ? ['remove' as const]
      : []),
    ...(!c.restricted && c.evidence === 'available' && c.visibility === 'Visible'
      ? ['escalate' as const]
      : []),
  ];
}
const bounded = (text: string, min = 10) => text.trim().length >= min && text.trim().length <= 1000;
export function reportErrors(
  record: WorkRecord,
  draft: ReportDraft,
  actor: string,
  restricted: boolean,
) {
  const errors: Partial<Record<keyof ReportDraft | 'case', string>> = {};
  const c = record.report;
  if (!c || (c.restricted && !restricted)) return { case: 'Restricted review access required.' };
  if (!record.owner || record.owner !== actor)
    errors.case = 'Assign this record to yourself before acting.';
  const routine = ['start', 'note', 'priority'].includes(draft.action);
  if (!routine && !reportActions(record).includes(draft.action))
    errors.case = 'This action is no longer available.';
  if (routine && draft.action !== 'note' && record.status === 'Resolved')
    errors.case = 'Reopen the review first.';
  if (draft.action === 'start' && record.status !== 'Pending review')
    errors.case = 'This review has already started.';
  if (
    !['start', 'information'].includes(draft.action) &&
    !bounded(draft.reason, draft.action === 'note' ? 1 : 10)
  )
    errors.reason = 'Enter ' + (draft.action === 'note' ? '1' : '10') + '–1,000 characters.';
  if (draft.action === 'information' && !validFollowUpDate(draft.followUp))
    errors.followUp = 'Enter a valid follow-up date or clear it.';
  if (
    ['remove', 'no_violation', 'escalate', 'urgent_escalate'].includes(draft.action) &&
    c.evidence !== 'available'
  )
    errors.case =
      'Evidence is unavailable. Resolve the read problem or request information before deciding.';
  if (
    [
      'information',
      'remove',
      'no_violation',
      'escalate',
      'urgent_escalate',
      'verified_removal',
      'not_actionable',
    ].includes(draft.action) &&
    !bounded(draft.notice)
  )
    errors.notice = 'Enter a clear response of 10–1,000 characters.';
  if (['remove', 'escalate', 'urgent_escalate'].includes(draft.action)) {
    if (!policies.some((policy) => policy === draft.policy))
      errors.policy = 'Choose the policy supported by the evidence.';
    const levels =
      draft.action === 'urgent_escalate'
        ? ['level_3']
        : c.restricted || draft.action === 'escalate'
          ? ['level_2', 'level_3']
          : ['level_1', 'level_2'];
    if (!levels.includes(draft.severity)) errors.severity = 'Choose a permitted severity.';
    if (
      c.restricted &&
      draft.action === 'remove' &&
      !['warning', 'temporary_restriction', 'permanent_ban'].includes(draft.account)
    )
      errors.account = 'Choose the account consequence explicitly.';
    if (
      c.restricted &&
      draft.action === 'remove' &&
      draft.account === 'temporary_restriction' &&
      !['1', '3', '7', '30'].includes(draft.days)
    )
      errors.days = 'Choose a supported duration.';
  }
  if (draft.action === 'verified_removal') {
    if (c.visibility !== 'Removed') errors.case = 'The linked content must be removed first.';
    if (!bounded(draft.access, 20))
      errors.access = 'Record 20–1,000 characters of access verification.';
    if (!bounded(draft.copies, 20))
      errors.copies = 'Record 20–1,000 characters of identical-copy review.';
  }
  return errors;
}
export function applyReportAction(
  record: WorkRecord,
  draft: ReportDraft,
  actor: string,
  restricted: boolean,
  revision: number,
  at: string,
): WorkRecord {
  if (
    !record.report ||
    revision !== record.report.revision ||
    Object.keys(reportErrors(record, draft, actor, restricted)).length
  )
    return record;
  const c = { ...record.report, revision: revision + 1 };
  const action = draft.action;
  if (action === 'workflow_escalate') c.escalation = { reason: draft.reason.trim(), actor, at };
  let status = record.status;
  if (['start', 'resume', 'reopen', 'escalate'].includes(action)) status = 'In progress';
  if (action === 'information') {
    status = 'Information needed';
    c.followUp = { question: draft.notice.trim(), due: draft.followUp };
  }
  if (action === 'resume') {
    delete c.followUp;
    c.response = { text: draft.reason.trim(), actor, at };
  }
  if (action === 'no_violation' && c.visibility === 'Quarantined') c.visibility = 'Visible';
  if (['no_violation', 'not_actionable', 'verified_removal', 'reclose'].includes(action))
    status = 'Resolved';
  if (action === 'remove') {
    c.visibility = 'Removed';
    status = record.type === 'Removal request' ? 'In progress' : 'Resolved';
  }
  if (action === 'escalate' || action === 'urgent_escalate') {
    c.visibility = 'Quarantined';
    c.restricted = true;
  }
  if (
    ['remove', 'no_violation', 'escalate', 'urgent_escalate', 'not_actionable'].includes(action)
  ) {
    c.decision = {
      action,
      label: reportActionLabels[action],
      reason: draft.reason.trim(),
      notice: draft.notice.trim(),
      policy: draft.policy,
      severity: draft.severity,
      account:
        c.restricted && action === 'remove'
          ? draft.account +
            (draft.account === 'temporary_restriction' ? ` (${draft.days} days)` : '')
          : 'Unchanged',
      actor,
      at,
    };
  }
  if (action === 'verified_removal') {
    c.accessReview = draft.access.trim();
    c.copiesReview = draft.copies.trim();
  }
  c.events = [
    {
      at,
      actor,
      text: [
        reportActionLabels[action] + (action === 'priority' ? ': ' + draft.priority : ''),
        action !== 'information' && draft.reason.trim(),
        draft.policy && `Policy: ${draft.policy} · ${draft.severity}`,
        draft.notice && `Response: ${draft.notice.trim()}`,
        draft.account &&
          `Account: ${draft.account}${draft.account === 'temporary_restriction' ? ' ' + draft.days + ' days' : ''}`,
        action === 'information' && draft.followUp && `Follow-up date: ${draft.followUp}`,
        draft.access && `Access verification: ${draft.access}`,
        draft.copies && `Identical-copy review: ${draft.copies}`,
      ]
        .filter(Boolean)
        .join('\n'),
    },
    ...c.events,
  ];
  return {
    ...record,
    status,
    priority: action === 'priority' ? draft.priority : record.priority,
    report: c,
  };
}
