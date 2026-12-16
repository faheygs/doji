// Invoked only inside the existing network-disabled development clean room.
import assert from 'node:assert/strict';
import { source } from './integration.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';

export function verifyReportIntake(
  sql: (s: string) => string,
  call: (
    actor: string,
    name: string,
    args: Record<string, unknown>,
  ) => { ok: boolean; result?: unknown },
) {
  // Previous suites deliberately exercise retaining rollback; restore the exact
  // reviewed history route in this disposable fixture before testing integration.
  sql(source('supabase/overlays/report_user_history_development_v2.sql'));
  sql(`grant execute on function public.admin_report_user_history_v2(uuid,text,timestamptz,uuid,integer) to doji_employee;
    update report_history_private.settings set enabled=true,context_enabled=true`);
  const id = '99410000-0000-4000-8000-000000000001';
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
   from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)`);
  const before = fingerprint();
  sql(source('supabase/overlays/report_intake_preservation_v1.sql'));
  sql('update report_intake_private.settings set enabled=true');
  sql(`insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
   values('${id}','99010000-0000-4000-8000-000000000001','99010000-0000-4000-8000-000000000002',
    'account','spam_scam','spam','Original synthetic complaint');
   insert into public.admin_report_triage(report_id,assigned_to,assigned_at) values('${id}','${staff(1)}',now())
   on conflict(report_id) do update set assigned_to=excluded.assigned_to,assigned_at=excluded.assigned_at;`);
  const read = () => call(staff(1), 'get_admin_report_case_v3', { p_report_id: id });
  assert.equal(read().ok, true);
  assert.equal(
    (read().result as { reporter_statement: string }).reporter_statement,
    'Original synthetic complaint',
  );
  const decision = {
    p_report_id: id,
    p_action: 'no_violation',
    p_policy_code: 'no_violation',
    p_severity: 'none',
    p_reason: 'Different synthetic reviewer rationale',
    p_user_notice: 'Synthetic closure notice for qualification',
    p_account_action: null,
    p_restriction_days: null,
    p_idempotency_key: 'intake-preservation-test-001',
  };
  const closed = call(staff(1), 'admin_decide_report_v3', decision);
  assert.equal(closed.ok, true, JSON.stringify(closed));
  assert.equal(call(staff(1), 'admin_decide_report_v3', decision).ok, true, 'Identical replay');
  const result = read().result as {
    reporter_statement: string;
    current_decision: { rationale: string };
  };
  assert.equal(result.reporter_statement, 'Original synthetic complaint');
  assert.equal(result.current_decision.rationale, decision.p_reason);
  assert.equal(
    sql(`select count(*) from public.moderation_decisions where report_id='${id}'`),
    '1',
  );
  const page = call(staff(1), 'get_admin_personal_work_page_conversation_v1', {
    p_kind: 'report',
    p_state: 'completed',
    p_limit: 20,
    p_after_at: null,
    p_after_key: null,
  });
  assert.equal(page.ok, true, JSON.stringify(page));
  assert.ok(
    (page.result as { items: { id: string; subject: string }[] }).items.some(
      (r) => r.id === id && r.subject === 'Scam, fraud or spam · Account',
    ),
  );
  assert.equal(
    sql(
      `select count(*) from report_intake_private.statements where provenance='legacy_unavailable' and statement is not null`,
    ),
    '0',
  );
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'doji_employee',
    'doji_staging_development',
  ]) {
    assert.equal(
      sql(`select has_table_privilege('${role}','report_intake_private.statements','select')`),
      'f',
    );
    assert.equal(
      sql(
        `select has_function_privilege('${role}','portal_reference_private.project(text,jsonb,jsonb)','execute')`,
      ),
      'f',
    );
  }
  sql(`update report_history_private.settings set enabled=true,context_enabled=true`);
  const history = call(staff(1), 'admin_report_user_history_v2', {
    p_report_id: id,
    p_kind: 'report',
    p_limit: 20,
  });
  assert.equal(history.ok, true, JSON.stringify(history));
  const entry = (
    history.result as {
      items: { id: string; context: { statement: string; statement_source: string } }[];
    }
  ).items.find((r) => r.id === id);
  assert.equal(entry?.context.statement, 'Original synthetic complaint');
  assert.equal(entry?.context.statement_source, 'preserved_intake');
  assert.equal(fingerprint(), before, 'Member/public definitions and grants unchanged');
  const saved = sql(
    'select md5(jsonb_agg(to_jsonb(s) order by report_id)::text) from report_intake_private.statements s',
  );
  sql(source('supabase/overlays/report_intake_preservation_v1.rollback.sql'));
  assert.equal((read().result as { reporter_statement?: string }).reporter_statement, undefined);
  assert.equal(
    sql(
      'select md5(jsonb_agg(to_jsonb(s) order by report_id)::text) from report_intake_private.statements s',
    ),
    saved,
  );
  sql('update report_intake_private.settings set enabled=true');
  assert.equal(
    (read().result as { reporter_statement: string }).reporter_statement,
    'Original synthetic complaint',
  );
  console.log(
    'PASS: original intake survives decision/replay, meaningful bounded queue titles, history provenance, denied direct reads, member contract fingerprints and retaining rollback',
  );
}
