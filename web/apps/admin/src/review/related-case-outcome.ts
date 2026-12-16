import type { RelatedCase } from './related-report-history';

const words = (value: string | null) => value?.replaceAll('_', ' ') ?? 'Not recorded';
const actions: Record<string, string> = {
  no_violation: 'No violation found; closed without action.',
  remove_profile_photo: 'Profile photo removed.',
  remove_content: 'Reported content removed.',
  quarantine: 'Content quarantined pending safety review; not a final violation finding.',
};

/** Summarize only an unambiguous, explicitly linked decision and appeal. */
export function caseOutcome(group: RelatedCase, complete: boolean) {
  const report = group.events.find((event) => event.kind === 'report');
  const decisions = group.events.filter((event) => event.kind === 'decision');
  const appeals = group.events.filter((event) => event.kind === 'appeal');
  const decision = decisions.length === 1 ? decisions[0] : undefined;
  const appeal = appeals.length === 1 ? appeals[0] : undefined;
  const result = {
    headline: 'Review the case history',
    reported: report
      ? ({ privacy: 'Privacy concern', spam_scam: 'Spam or scam' }[report.policy] ??
        words(report.policy).replace(/^./, (letter) => letter.toUpperCase()))
      : 'Report details not in loaded history.',
    decision: decision
      ? `${actions[decision.action ?? ''] ?? `Recorded action: ${words(decision.action)}.`}${decision.state === 'reversed' ? ' This decision was reversed.' : decision.state === 'superseded' ? ' This decision was superseded.' : ''}`
      : decisions.length
        ? 'Multiple decisions recorded; see case history.'
        : 'No decision in loaded history.',
    appeal:
      appeals.length > 1
        ? 'Multiple appeals recorded; see case history.'
        : appeal
          ? ({
              upheld: 'Appeal upheld the reviewed decision.',
              reversed: 'Appeal overturned the reviewed decision.',
              pending: 'Appeal awaiting review.',
              closed_account_deleted:
                'Appeal closed after account deletion; not a finding on the decision.',
            }[appeal.state] ?? `Recorded appeal status: ${words(appeal.state)}.`)
          : complete
            ? 'No appeal recorded.'
            : 'No appeal in loaded history.',
  };
  if (!complete) return { ...result, headline: 'Partial case history' };
  if (!decision) {
    if (!decisions.length) result.headline = 'No decision recorded';
    return result;
  }
  if (decisions.length !== 1 || appeals.length > 1) return result;
  if (appeal && appeal.context?.decision_id !== decision.id) return result;
  if (decision.state === 'reversed') {
    result.headline =
      appeal?.state === 'reversed' ? 'Decision overturned on appeal' : 'Decision reversed';
  } else if (decision.state === 'superseded') {
    result.headline = 'Decision replaced';
  } else if (decision.state === 'active') {
    if (appeal?.state === 'reversed') return result; // Inconsistent snapshots must not imply a standing finding.
    result.headline =
      decision.action === 'quarantine'
        ? 'Awaiting safety review'
        : decision.action === 'no_violation'
          ? 'No violation found'
          : appeal?.state === 'upheld'
            ? 'Decision upheld on appeal'
            : appeal?.state === 'pending'
              ? 'Decision under appeal'
              : 'Decision stands';
  }
  return result;
}
