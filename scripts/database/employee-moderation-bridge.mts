import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { source, quote } from './integration.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';
import { employeeModerationContracts } from '../../infra/portal-identity/employee-moderation-contracts.mts';

// Runs inside the caller's owned, network-disabled synthetic database only.
export function verifyEmployeeModerationBridge(sql: (query: string) => string, member: string) {
  for (const name of ['report_conversation_commands_v1', 'report_workflow_escalation_v1',
    'report_ownership_v1', 'report_user_history_v1', 'report_user_history_v2',
    'safety_removal_conversation_v1', 'safety_removal_reply_workflow_v1',
    'safety_removal_ownership_v1', 'development_idea_review_v1'])
    sql(source(`supabase/overlays/${name}.sql`));
  for (const [name, contract] of Object.entries(employeeModerationContracts)) {
    const signature = `public.${name}(${contract.types.join(',')})`;
    assert.equal(sql(`select to_regprocedure(${quote(signature)}) is not null`), 't', signature);
    const fields = JSON.parse(sql(`select to_json(proargnames) from pg_proc where oid=${quote(signature)}::regprocedure`));
    assert.deepEqual(fields, contract.fields, `Exact SQL argument order: ${name}`);
  }
  const fingerprint = () => sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
    from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)`);
  const before = fingerprint();
  sql(source('supabase/overlays/employee_moderation_bridge_v1.sql'));
  assert.equal(fingerprint(), before, 'Bridge does not change any member/public/storage contract');
  const signature = 'portal_identity_private.employee_moderation_rpc_v1(text,text,text,text,boolean,text,jsonb)';
  for (const role of ['anon', 'authenticated', 'doji_employee', 'doji_business', 'service_role', 'doji_staging_development'])
    assert.equal(sql(`select has_function_privilege('${role}','${signature}','execute')`), 'f', role);
  const client = 'client_01M3T5GJM7JZVQQ7CGHNJD0QMZ';
  const invoke = (name: string, input: Record<string, unknown>, opts: { mfa?: boolean; audience?: string; subject?: string } = {}) => {
    const args = { ...employeeModerationContracts[name]?.defaults, ...input };
    const expression = `portal_identity_private.employee_moderation_rpc_v1('https://api.workos.com/user_management/${client}',
      ${quote(opts.audience ?? client)},${quote(opts.subject ?? 'user_dev_1')},'session_bridge',${opts.mfa ?? true},${quote(name)},${quote(JSON.stringify(args))}::jsonb)`;
    return JSON.parse(sql(`begin;set local role doji_employee_application;select ${expression};rollback;`));
  };
  sql('update portal_identity_private.employee_rpc_settings set enabled=true');
  assert.throws(() => invoke('admin_moderation_overview_v2', { p_queue: 'moderation' }), /./, 'Bridge gate closed');
  sql(`update portal_identity_private.employee_moderation_settings set enabled=true;
    update report_conversation_private.settings set enabled=true;
    update report_ownership_private.settings set enabled=true;
    update report_history_private.settings set enabled=true,context_enabled=true`);
  for (const opts of [{ mfa: false }, { audience: 'wrong' }, { subject: 'not_an_employee' }])
    assert.throws(() => invoke('admin_moderation_overview_v2', { p_queue: 'moderation' }, opts), /./);
  assert.throws(() => invoke('member_reply_report_information_v1', {}), /./, 'Member command is never admitted');
  assert.throws(() => invoke('admin_moderation_overview_v2', { p_queue: 'moderation', actor_id: staff(1) }), /./);
  assert.ok(invoke('admin_moderation_overview_v2', { p_queue: 'moderation' }));
  const report = '99750000-0000-4000-8000-000000000001';
  sql(`insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
    values('${report}','${member}','${member}','account','spam_scam','spam','Synthetic employee bridge complaint')`);
  const assignment = invoke('admin_report_assignment_v1', { p_report_id: report });
  assert.ok(assignment.items.length > 0);
  assert.ok(invoke('admin_report_conversation_v1', { p_report_id: report }));
  assert.ok(invoke('admin_report_user_history_v2', { p_report_id: report }));
  // Commands are exercised in one transaction, then rolled back. Retries use the
  // actual stored receipt; the fixture does not synthesize successful outcomes.
  const key = randomUUID();
  const args = { p_report_id: report, p_command_id: key, p_target: staff(1),
    p_expected_owner: null, p_expected_updated_at: null, p_reason: 'Synthetic employee bridge assignment.' };
  const expression = `portal_identity_private.employee_moderation_rpc_v1('https://api.workos.com/user_management/${client}',
    '${client}','user_dev_1','session_bridge',true,'admin_assign_report_v1',${quote(JSON.stringify(args))}::jsonb)`;
  const receipts = sql(`begin;set local role doji_employee_application;select ${expression};select ${expression};rollback;`).split('\n').map(s => JSON.parse(s));
  assert.equal(receipts[0].replayed, false);
  assert.equal(receipts[1].replayed, true);
  assert.deepEqual({ ...receipts[0], replayed: true }, receipts[1], 'Identical retry preserves the original assignment and request ID');
  const claimsCheck = `select jsonb_build_array(current_setting('request.jwt.claims',true),
    current_setting('request.jwt.claim',true),current_setting('request.jwt.claim.sub',true),
    current_setting('request.jwt.claim.role',true),current_setting('request.jwt.claim.email',true))`;
  const identityClaims = ['request.jwt.claims','request.jwt.claim','request.jwt.claim.sub','request.jwt.claim.role','request.jwt.claim.email'];
  const seeds = identityClaims.map((name, index) => `set local ${name}='prior-${index}';`).join('\n');
  const snapshots = sql(`begin;set local role doji_employee_application;${seeds}
    select ${expression};${claimsCheck};
    do $$begin perform portal_identity_private.employee_moderation_rpc_v1(
      'https://api.workos.com/user_management/${client}','${client}','user_dev_1','session_bridge',true,
      'admin_report_conversation_v1','{"p_report_id":"not-a-uuid","p_before_at":null,"p_before_id":null,"p_limit":10}'::jsonb);
      raise exception 'Expected rejected UUID';exception when invalid_text_representation then null;end$$;
    ${claimsCheck};rollback;`).split('\n').map(s => JSON.parse(s));
  assert.deepEqual(snapshots[1], identityClaims.map((_, index) => `prior-${index}`));
  assert.deepEqual(snapshots[2], snapshots[1], 'Employee context cannot leak after a rejected delegated operation');
  const history = sql('select count(*) from public.admin_report_triage');
  sql(source('supabase/overlays/employee_moderation_bridge_v1.rollback.sql'));
  assert.equal(sql('select count(*) from public.admin_report_triage'), history);
  assert.throws(() => invoke('admin_moderation_overview_v2', { p_queue: 'moderation' }), /./);
  assert.equal(fingerprint(), before, 'Retaining rollback leaves public/member contracts unchanged');
  console.log('PASS: employee moderation bridge admission, exact signatures, real reads/assignment retry, member isolation and retaining rollback.');
}
