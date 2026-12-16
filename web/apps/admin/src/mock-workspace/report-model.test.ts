import { describe, expect, it } from 'vitest';
import { initialRecords, type WorkRecord } from './model';
import {
  applyReportAction,
  blankReportDraft,
  reportActions,
  reportErrors,
  type ReportDraft,
} from './report-model';

const record = (id = 'RPT-1041'): WorkRecord => ({
  ...structuredClone(initialRecords.find((r) => r.id === id)!),
  owner: 'Gavin Fahey',
  status: id === 'RPT-1038' ? 'Resolved' : 'In progress',
});
const draft = (extra: Partial<ReportDraft> = {}): ReportDraft => ({
  ...blankReportDraft(),
  reason: 'Reviewed the exact target and surrounding context.',
  notice: 'We reviewed the reported content and recorded this outcome.',
  ...extra,
});
const apply = (r = record(), d = draft()) =>
  applyReportAction(r, d, 'Gavin Fahey', true, r.report!.revision, '2026-11-22T17:00:00Z');

describe('mock report triage', () => {
  it('workflow escalation retains owner, access, visibility and pending information', () => {
    const waiting = apply(record(), draft({ action: 'information' }));
    const escalated = apply(
      waiting,
      draft({
        action: 'workflow_escalate',
        notice: '',
        reason: 'Requires urgent reviewer attention.',
      }),
    );
    expect(escalated.owner).toBe(waiting.owner);
    expect(escalated.status).toBe('Information needed');
    expect(escalated.report!.restricted).toBe(waiting.report!.restricted);
    expect(escalated.report!.visibility).toBe(waiting.report!.visibility);
    expect(escalated.report!.followUp).toEqual(waiting.report!.followUp);
    expect(escalated.report!.decision).toEqual(waiting.report!.decision);
    expect(escalated.report!.escalation?.reason).toBe('Requires urgent reviewer attention.');
  });
  it('rejects out-of-state commands, not just unavailable menu items', () => {
    const pending = { ...record(), owner: null, status: 'Pending review' as const };
    expect(reportActions(pending)).toEqual([]);
    const waiting = apply(record(), draft({ action: 'information' }));
    expect(reportActions(waiting)).toEqual(['workflow_escalate', 'resume', 'urgent_escalate']);
    for (const action of [
      'information',
      'no_violation',
      'remove',
      'escalate',
      'reopen',
      'reclose',
      'verified_removal',
      'not_actionable',
      'start',
    ] as const) {
      expect(
        apply(waiting, draft({ action, policy: 'harassment_bullying', severity: 'level_2' })),
      ).toBe(waiting);
    }
    expect(apply(record(), draft({ action: 'resume' }))).toEqual(record());
    const closed = apply(record(), draft());
    expect(reportActions(closed)).toEqual(['reopen']);
    expect(apply(closed, draft({ action: 'information' }))).toBe(closed);
  });
  it('permits documented emergency protection without clearing the outstanding request', () => {
    const waiting = apply(record(), draft({ action: 'information' }));
    const emergency = draft({
      action: 'urgent_escalate',
      policy: 'violence_threats',
      severity: 'level_3',
    });
    expect(apply(waiting, { ...emergency, reason: '' })).toBe(waiting);
    expect(apply(waiting, { ...emergency, severity: 'level_2' })).toBe(waiting);
    const protectedCase = apply(waiting, emergency);
    expect(protectedCase.status).toBe('Information needed');
    expect(protectedCase.report!.followUp).toEqual(waiting.report!.followUp);
    expect(protectedCase.report!.visibility).toBe('Quarantined');
    expect(protectedCase.report!.restricted).toBe(true);
    expect(protectedCase.report!.decision!.account).toBe('Unchanged');
    expect(reportActions(protectedCase)).toEqual(['workflow_escalate', 'resume']);
    expect(
      applyReportAction(
        protectedCase,
        draft({ action: 'resume' }),
        'Gavin Fahey',
        false,
        protectedCase.report!.revision,
        'now',
      ),
    ).toBe(protectedCase);
  });
  it('requires assignment, current revision and restricted authorization', () => {
    const r = record();
    expect(applyReportAction(r, draft(), 'Jordan Lee', false, 0, 'now')).toBe(r);
    expect(applyReportAction(r, draft(), 'Gavin Fahey', true, 5, 'now')).toBe(r);
    const safety = record('SAFE-1042');
    expect(applyReportAction(safety, draft(), 'Gavin Fahey', false, 0, 'now')).toBe(safety);
    expect(apply({ ...r, owner: null })).toEqual({ ...r, owner: null });
  });
  it('starts without requiring a decision rationale and never changes enforcement', () => {
    const r = apply(
      { ...record(), status: 'Pending review' },
      { ...blankReportDraft(), action: 'start' },
    );
    expect(r.status).toBe('In progress');
    expect(r.report!.decision).toBeUndefined();
    expect(r.report!.visibility).toBe('Visible');
  });
  it('requires only outcome-specific fields', () => {
    const information = draft({ action: 'information', reason: '' });
    expect(reportErrors(record(), information, 'Gavin Fahey', true)).toEqual({});
    expect(apply(record(), information).status).toBe('Information needed');
    expect(
      reportErrors(record(), { ...information, notice: '' }, 'Gavin Fahey', true),
    ).toHaveProperty('notice');
    for (const followUp of ['invalid', '2026-02-30', '2026-2-01', '1899-12-31', '2100-01-01']) {
      expect(apply(record(), { ...information, followUp })).toEqual(record());
    }
    expect(
      apply(record(), { ...information, followUp: '2028-02-29' }).report!.events[0]!.text,
    ).toContain('Follow-up date: 2028-02-29');
    expect(reportErrors(record(), draft(), 'Gavin Fahey', true)).toEqual({});
    const errors = reportErrors(record(), draft({ action: 'remove' }), 'Gavin Fahey', true);
    expect(errors).toHaveProperty('policy');
    expect(errors).toHaveProperty('severity');
    expect(errors).not.toHaveProperty('account');
    expect(
      reportErrors(record(), draft({ reason: '', notice: '' }), 'Gavin Fahey', true),
    ).toHaveProperty('notice');
  });
  it.each(['Post', 'Comment', 'Poll response', 'Profile photo'] as const)(
    'removes only the %s target and preserves evidence',
    (kind) => {
      const r = record();
      r.report!.target.kind = kind;
      const next = apply(
        r,
        draft({ action: 'remove', policy: 'harassment_bullying', severity: 'level_1' }),
      );
      expect(next.status).toBe('Resolved');
      expect(next.report!.visibility).toBe('Removed');
      expect(next.report!.target).toEqual(r.report!.target);
      expect(r.report!.visibility).toBe('Visible');
    },
  );
  it('never offers whole-profile removal or bypasses missing evidence', () => {
    const r = record();
    r.report!.target.kind = 'Profile';
    expect(reportActions(r)).not.toContain('remove');
    r.report!.evidence = 'unavailable';
    expect(reportActions(r)).toEqual(['workflow_escalate', 'information']);
    expect(apply(r)).toBe(r);
    expect(apply(r, draft({ action: 'information', followUp: '2026-11-23' })).status).toBe(
      'Information needed',
    );
  });
  it('retains information requests, resumes manually and preserves original target', () => {
    const r = record();
    expect(apply(r, draft({ action: 'information' })).status).toBe('Information needed');
    const waiting = apply(r, draft({ action: 'information', followUp: '2026-11-23' }));
    expect(waiting.report!.followUp?.due).toBe('2026-11-23');
    expect(waiting.due).toBe(r.due);
    expect(apply(waiting, { ...blankReportDraft(), action: 'resume' })).toBe(waiting);
    const resumed = apply(
      waiting,
      draft({
        action: 'resume',
        reason: 'Requester supplied the original comment context via the receipt.',
      }),
    );
    expect(resumed.status).toBe('In progress');
    expect(resumed.report!.followUp).toBeUndefined();
    expect(resumed.report!.response).toEqual({
      text: 'Requester supplied the original comment context via the receipt.',
      actor: 'Gavin Fahey',
      at: '2026-11-22T17:00:00Z',
    });
  });
  it('reopens and recloses without changing or duplicating the final enforcement', () => {
    const removed = apply(
      record(),
      draft({ action: 'remove', policy: 'harassment_bullying', severity: 'level_1' }),
    );
    const reopened = apply(removed, draft({ action: 'reopen' }));
    expect(reopened.report!.visibility).toBe('Removed');
    expect(reportActions(reopened)).toEqual(['information', 'reclose']);
    expect(apply(reopened, draft({ action: 'reclose' })).report!.decision).toEqual(
      removed.report!.decision,
    );
    expect(
      applyReportAction(removed, draft({ action: 'remove' }), 'Gavin Fahey', true, 0, 'now'),
    ).toBe(removed);
  });
  it('enforces the state machine even when an unavailable action is invoked directly', () => {
    const unassigned = { ...record(), owner: null, status: 'Pending review' as const };
    expect(reportActions(unassigned)).toEqual([]);
    const waiting = apply(record(), draft({ action: 'information' }));
    expect(reportActions(waiting)).toEqual(['workflow_escalate', 'resume', 'urgent_escalate']);
    for (const action of [
      'information',
      'no_violation',
      'remove',
      'escalate',
      'reopen',
      'reclose',
      'verified_removal',
      'not_actionable',
      'start',
    ] as const) {
      expect(
        apply(waiting, draft({ action, policy: 'harassment_bullying', severity: 'level_2' })),
      ).toBe(waiting);
    }
    expect(apply(record(), draft({ action: 'resume' }))).toEqual(record());
    const closed = apply(record(), draft());
    expect(reportActions(closed)).toEqual(['reopen']);
    expect(apply(closed, draft({ action: 'information' }))).toBe(closed);
  });
  it('requires restricted consequence and separate removal verification', () => {
    const r = record('SAFE-1042');
    const removal = draft({
      action: 'remove',
      policy: 'nonconsensual_intimate_imagery',
      severity: 'level_2',
    });
    expect(apply(r, removal)).toBe(r);
    const removed = apply(r, { ...removal, account: 'temporary_restriction', days: '3' });
    expect(removed.status).toBe('In progress');
    expect(apply(removed, draft({ action: 'verified_removal' }))).toBe(removed);
    const closed = apply(
      removed,
      draft({
        action: 'verified_removal',
        access: 'Verified the original and derivative access paths.',
        copies: 'Reviewed the known identical-copy set and verified removal.',
      }),
    );
    expect(closed.status).toBe('Resolved');
    expect(closed.report!.decision).toEqual(removed.report!.decision);
    expect(closed.report!.events[0]!.text).toContain('Identical-copy review');
  });
  it('quarantines without a final violation and routes to restricted review', () => {
    const escalated = apply(
      record(),
      draft({ action: 'escalate', policy: 'child_safety', severity: 'level_3' }),
    );
    expect(escalated.status).toBe('In progress');
    expect(escalated.report!.restricted).toBe(true);
    expect(escalated.report!.visibility).toBe('Quarantined');
    expect(apply(escalated).report!.visibility).toBe('Visible');
  });
});
