import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';

// Synthetic fixtures in the caller's disposable, network-disabled database.
export function verifyRecoveryDecisionFamilies(
  sql: (query: string) => string,
  member: string,
  invoke: (
    action: string,
    kind: string,
    id: string,
    key?: string | null,
    name?: string | null,
    args?: unknown,
  ) => { intent: { state: string; receipt: unknown } },
) {
  const id = (n: number) => `99780000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const effects = () =>
    sql(`select jsonb_build_array(
    (select count(*) from public.admin_audit_log where action not in ('report.evidence_viewed','appeal.case_viewed','safety.case_viewed')),
    (select count(*) from public.command_receipts),
    (select count(*) from public.admin_employee_command_receipts),
    (select count(*) from public.moderation_decisions),
    (select count(*) from public.safety_removal_history))`);
  const decide = (kind: string, record: string, key: string, name: string, args: unknown) => {
    const before = effects();
    const prepared = invoke('prepare', kind, record, key, name, args);
    assert.equal(prepared.intent.state, 'prepared');
    assert.deepEqual(invoke('read', kind, record), prepared);
    // Existing protected reads can audit evidence access; domain decisions cannot run here.
    assert.equal(effects(), before);
    const first = invoke('execute', kind, record, key);
    assert.equal(first.intent.state, 'confirmed', JSON.stringify(first));
    assert.ok(first.intent.receipt);
    assert.notEqual(effects(), before);
    const committed = effects();
    assert.deepEqual(invoke('execute', kind, record, key), first);
    assert.deepEqual(invoke('read', kind, record), first);
    assert.equal(effects(), committed, 'No additional consequential effect on exact retry/read');
    invoke('acknowledge', kind, record, key);
  };

  sql(`insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
    values('${id(1)}','${member}','${member}','account','spam_scam','spam','Synthetic recovery appeal complaint');
    insert into public.moderation_decisions(id,report_id,affected_user_id,content_kind,action,policy_code,severity,rationale,user_notice,decided_by)
    values('${id(2)}','${id(1)}','${member}','account','no_violation','no_violation','none',
      'Synthetic original decision rationale','Synthetic original member notice','${staff(2)}');
    insert into public.moderation_appeals(id,decision_id,user_id,statement)
    values('${id(3)}','${id(2)}','${member}','Synthetic appeal context for recovery testing');
    insert into staff_workflow_private.ownership(kind,case_id,assigned_to)
    values('appeal','${id(3)}','${staff(1)}');`);
  const appealKey = randomUUID();
  decide('appeal', id(3), appealKey, 'admin_review_moderation_appeal', {
    p_appeal_id: id(3),
    p_outcome: 'uphold',
    p_reason: 'Synthetic independent appeal assessment rationale',
    p_idempotency_key: appealKey,
  });
  assert.equal(sql(`select status from public.moderation_appeals where id='${id(3)}'`), 'upheld');

  sql(`update safety_conversation_private.settings set enabled=true;
    update safety_ownership_private.settings set enabled=true;
    insert into public.safety_removal_cases(id,token_hash,request_hash,request,queue,priority,state,deadline_at,assigned_to)
    values('${id(4)}','${'b'.repeat(64)}','synthetic-recovery','{"statement":"Synthetic removal complaint"}',
      'moderation','normal','reviewing','2030-01-01','${staff(1)}');`);
  const removalKey = randomUUID();
  decide('removal', id(4), removalKey, 'admin_safety_removal_command_v1', {
    p_id: id(4),
    p_revision: Number(sql(`select revision from public.safety_removal_cases where id='${id(4)}'`)),
    p_command_id: removalKey,
    p_input: {
      action: 'not_actionable',
      note: 'Synthetic removal assessment rationale.',
      message: 'Synthetic request resolved without removal.',
    },
  });
  assert.equal(
    sql(`select state from public.safety_removal_cases where id='${id(4)}'`),
    'not_actionable',
  );

  for (const [n, outcome] of [
    [5, 'approved'],
    [6, 'rejected'],
  ] as const) {
    sql(`insert into public.challenge_suggestions(id,user_id,kind,body,body_hash,options,status)
      values('${id(n)}','${member}','question','Synthetic recovery prompt ${n}','recovery-fixture-${n}','[]','pending');
      insert into staff_workflow_private.ownership(kind,case_id,assigned_to)
      values('suggestion','${id(n)}','${staff(1)}');`);
    const key = randomUUID();
    const args = {
      p_kind: 'suggestions',
      p_action: outcome,
      p_id: id(n),
      p_version: sql(
        `select md5(to_jsonb(s)::text) from public.challenge_suggestions s where id='${id(n)}'`,
      ),
      p_input: {},
      p_reason: 'Synthetic submitted Doji decision rationale.',
      p_idempotency_key: key,
    };
    decide('suggestion', id(n), key, 'admin_editorial_command_v1', args);
    assert.equal(
      sql(`select status from public.challenge_suggestions where id='${id(n)}'`),
      outcome,
    );
    const next = randomUUID();
    assert.throws(
      () =>
        invoke('prepare', 'suggestion', id(n), next, 'admin_editorial_command_v1', {
          ...args,
          p_action: 'pending',
          p_idempotency_key: next,
        }),
      /identity mismatch/,
    );
  }
  console.log(
    'PASS: appeal, removal and accepted/rejected Doji recovery delegates actual atomic commands once.',
  );
}
