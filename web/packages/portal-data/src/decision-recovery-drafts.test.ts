import { expect, it } from 'vitest';
import {
  moderationRecoveryDraft,
  ideaRecoveryDraft,
  safetyRecoveryDraft,
} from './decision-recovery-drafts';
import { validRecoveryDraft } from './decision-recovery';
const id = '99770000-0000-4000-8000-000000000001',
  key = '99770000-0000-4000-8000-000000000002';
it('report and appeal recovery reuse the existing typed route mappings', () => {
  const report = moderationRecoveryDraft({
    id,
    key,
    kind: 'decision',
    action: 'no_violation',
    restricted: false,
    policy: 'no_violation',
    severity: 'none',
    account: null,
    days: null,
    reason: 'Synthetic reviewed original evidence',
    notice: 'Synthetic decision notice.',
  });
  expect(report.args).toEqual({
    p_report_id: id,
    p_action: 'no_violation',
    p_policy_code: 'no_violation',
    p_severity: 'none',
    p_account_action: null,
    p_restriction_days: null,
    p_reason: 'Synthetic reviewed original evidence',
    p_user_notice: 'Synthetic decision notice.',
    p_idempotency_key: key,
  });
  const appeal = moderationRecoveryDraft({
    id,
    key,
    kind: 'appeal',
    action: 'uphold',
    restricted: false,
    reason: 'Synthetic independent assessment',
    decisionId: key,
  });
  expect(appeal.args).toEqual({
    p_appeal_id: id,
    p_outcome: 'uphold',
    p_reason: 'Synthetic independent assessment',
    p_idempotency_key: key,
  });
  expect([report, appeal].every(validRecoveryDraft)).toBe(true);
  expect(() =>
    moderationRecoveryDraft({ id, key, kind: 'triage', action: 'claim', restricted: false }),
  ).toThrow();
});
it('removal action and final submission decisions retain exact command identity and revision', () => {
  const removal = safetyRecoveryDraft({
    p_id: id,
    p_command_id: key,
    p_revision: 4,
    p_input: {
      action: 'needs_information',
      note: 'Synthetic information request',
      message: 'Please provide the exact URL.',
    },
  });
  expect(removal.args.p_revision).toBe(4);
  const idea = {
    id,
    key,
    version: 'a'.repeat(32),
    revision: 2,
    action: 'approved' as const,
    reason: 'Synthetic accepted prompt.',
  };
  for (const action of ['approved', 'rejected'] as const) {
    const submission = ideaRecoveryDraft({ ...idea, action });
    expect(submission.args).toEqual({
      p_id: id,
      p_idempotency_key: key,
      p_kind: 'suggestions',
      p_action: action,
      p_reason: idea.reason,
      p_version: idea.version,
      p_input: {},
    });
    expect(validRecoveryDraft(submission)).toBe(true);
  }
  expect(validRecoveryDraft(removal)).toBe(true);
  expect(() => ideaRecoveryDraft({ ...idea, action: 'pending' })).toThrow();
  expect(() => safetyRecoveryDraft({ ...removal.args, p_revision: -1 } as never)).toThrow();
});
