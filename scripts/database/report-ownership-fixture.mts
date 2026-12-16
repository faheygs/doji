// Synthetic clean-room assertions only; caller owns a network-disabled database.
import assert from 'node:assert/strict';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';
import { source } from './integration.mts';
type Result = { ok: boolean; result?: unknown };
export function verifyReportOwnership(
  sql: (query: string) => string,
  call: (actor: string, name: string, args: Record<string, unknown>) => Result,
) {
  const id = (n: number) => `99110000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const report = id(1);
  const names = ['report_ownership_v1', 'report_ownership_development_v1'];
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)
 and p.proname not in ('admin_assign_report_v1','admin_report_assignment_v1')`);
  const before = fingerprint();
  for (const name of names) sql(source(`supabase/overlays/${name}.sql`));
  assert.equal(fingerprint(), before, 'No existing public/member function or grant changed');
  sql(`insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
 select '${report}',reporter_id,reported_user_id,target_kind,reason,reason_detail,'Synthetic assignment test'
 from public.reports where id='99010000-0000-4000-8000-000000000010';`);
  const read = (actor = staff(1)) =>
    call(actor, 'admin_report_assignment_v1', { p_report_id: report });
  assert.equal(read().ok, false, 'Disabled gate');
  sql('update report_ownership_private.settings set enabled=true');
  const current = () =>
    JSON.parse(
      sql(`select coalesce((select jsonb_build_object('owner',assigned_to,'version',updated_at)
 from public.admin_report_triage where report_id='${report}'),'{"owner":null,"version":null}'::jsonb)`),
    ) as { owner: string | null; version: string | null };
  const payload = (
    target: string,
    key: string,
    reason = 'Synthetic assignment with explicit justification.',
  ) => {
    const state = current();
    return {
      p_report_id: report,
      p_command_id: key,
      p_target: target,
      p_expected_owner: state.owner,
      p_expected_updated_at: state.version,
      p_reason: reason,
    };
  };
  assert.equal(read().ok, true);
  const initial = payload(staff(2), id(2));
  assert.equal(
    call(staff(2), 'admin_assign_report_v1', { ...initial, p_target: staff(1) }).ok,
    false,
    'Unassigned non-admin may only claim self',
  );
  assert.equal(
    call(staff(1), 'admin_assign_report_v1', { ...initial, p_reason: 'short' }).ok,
    false,
  );
  assert.equal(call(staff(1), 'admin_assign_report_v1', { ...initial, p_target: null }).ok, false);
  const first = call(staff(1), 'admin_assign_report_v1', initial);
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(current().owner, staff(2));
  assert.equal(
    call(staff(1), 'admin_assign_report_v1', initial).ok,
    true,
    'Exact replay after ownership changes',
  );
  assert.equal(
    call(staff(1), 'admin_assign_report_v1', {
      ...initial,
      p_reason: 'Changed assignment justification.',
    }).ok,
    false,
  );
  assert.equal(
    call(staff(1), 'admin_assign_report_v1', {
      ...initial,
      p_command_id: id(3),
      p_target: staff(1),
    }).ok,
    false,
    'Stale version',
  );
  assert.throws(
    () => sql(`update public.admin_report_triage set assigned_to=null where report_id='${report}'`),
    'Never unassign',
  );
  const quarantine = {
    p_report_id: report,
    p_action: 'escalate_restricted',
    p_policy_code: 'violence_threats',
    p_severity: 'level_3',
    p_reason: 'Synthetic restricted quarantine qualification.',
    p_user_notice: 'Synthetic review notice only.',
    p_account_action: null,
    p_restriction_days: null,
    p_idempotency_key: id(4),
  };
  const unchanged = sql(
    `select to_jsonb(t) from public.admin_report_triage t where report_id='${report}'`,
  );
  assert.equal(
    call(staff(2), 'admin_decide_report_v3', quarantine).ok,
    false,
    'Owner without restricted access cannot quarantine',
  );
  assert.equal(
    sql(`select to_jsonb(t) from public.admin_report_triage t where report_id='${report}'`),
    unchanged,
    'Failed quarantine is atomic',
  );
  sql(`update public.admin_employees set status='disabled' where id='${staff(3)}'`);
  assert.equal(
    call(staff(2), 'admin_assign_report_v1', payload(staff(3), id(5))).ok,
    false,
    'Inactive target',
  );
  sql(`update public.admin_employees set status='active' where id='${staff(3)}';
 update portal_identity_private.identities set revoked=true where principal_id='${staff(3)}'`);
  assert.equal(
    call(staff(2), 'admin_assign_report_v1', payload(staff(3), id(6))).ok,
    false,
    'Revoked target',
  );
  const reassign = payload(staff(1), id(7));
  assert.equal(
    call(staff(2), 'admin_assign_report_v1', reassign).ok,
    true,
    'Current owner may reassign',
  );
  assert.equal(current().owner, staff(1));
  assert.equal(
    sql(
      `select count(*) from public.admin_audit_log where entity_id='${report}' and action='report.reassigned' and reason='${reassign.p_reason}'`,
    ),
    '1',
  );
  assert.equal(
    call(staff(2), 'admin_assign_report_v1', reassign).ok,
    true,
    'Replay does not require still being owner',
  );
  assert.equal(
    sql(
      `select count(*) from public.admin_audit_log where entity_id='${report}' and action='report.reassigned'`,
    ),
    '1',
  );
  assert.equal(
    call(staff(2), 'admin_assign_report_v1', payload(staff(2), id(8))).ok,
    false,
    'Non-owner denied',
  );
  const assignedAt = sql(
    `select assigned_at from public.admin_report_triage where report_id='${report}'`,
  );
  const quarantined = call(staff(1), 'admin_decide_report_v3', quarantine);
  assert.equal(quarantined.ok, true, JSON.stringify(quarantined));
  assert.equal(
    current().owner,
    staff(1),
    'Quarantine without a pending question retains eligible owner',
  );
  assert.equal(
    sql(`select assigned_at from public.admin_report_triage where report_id='${report}'`),
    assignedAt,
  );
  assert.equal(read(staff(2)).ok, false, 'Restricted read denied');
  assert.equal(
    call(staff(1), 'admin_assign_report_v1', payload(staff(2), id(9))).ok,
    false,
    'Restricted target authorization',
  );
  for (const role of ['anon', 'authenticated', 'service_role', 'doji_business']) {
    assert.equal(
      sql(
        `select has_function_privilege('${role}','public.admin_assign_report_v1(uuid,uuid,uuid,uuid,timestamptz,text)','EXECUTE')`,
      ),
      'f',
    );
    assert.equal(
      sql(`select has_table_privilege('${role}','report_ownership_private.receipts','SELECT')`),
      'f',
    );
  }
  const receipts = sql('select count(*) from report_ownership_private.receipts');
  sql(source('supabase/overlays/report_ownership_v1.rollback.sql'));
  assert.equal(read().ok, false, 'Rollback disables new reads');
  assert.equal(
    call(staff(1), 'admin_assign_report_v1', initial).ok,
    false,
    'Rollback disables new writes',
  );
  assert.equal(
    sql('select count(*) from report_ownership_private.receipts'),
    receipts,
    'Rollback retains retry fences',
  );
  assert.equal(current().owner, staff(1), 'Rollback retains assignment');
  assert.equal(
    fingerprint(),
    before,
    'Existing member/public definitions and ACLs remain untouched',
  );
  console.log(
    'PASS: atomic assignment/reassignment, stale writes, exact replay, reasons, revocation, restricted-owner preservation, grants and retaining rollback',
  );
}
