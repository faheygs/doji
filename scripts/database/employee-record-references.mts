import assert from 'node:assert/strict';
import { employeeRecordReferences } from '../employee-record-references.mts';
import { quote } from './integration.mts';

/** Uses only the caller's network-disabled synthetic database. */
export function verifyEmployeeRecordReferences(sql: (query: string) => string) {
  const signature =
    'portal_identity_private.employee_rpc_v1(text,text,text,text,boolean,text,jsonb)';
  const definition = () => sql(`select pg_get_functiondef('${signature}'::regprocedure)`);
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
    from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)`);
  const before = fingerprint();
  const original = definition();
  const candidate = employeeRecordReferences(original);
  const acl = () => sql(`select proacl::text from pg_proc where oid='${signature}'::regprocedure`);
  const originalAcl = acl();
  sql(candidate.install);
  assert.equal(definition(), candidate.updated);
  assert.equal(acl(), originalAcl);
  const client = 'client_01M3T5GJM7JZVQQ7CGHNJD0QMZ';
  const invoke = (name: string, args: object, mfa = true, subject = 'user_dev_1') =>
    JSON.parse(
      sql(`begin;
    set local role doji_employee_application;
    select portal_identity_private.employee_rpc_v1('https://api.workos.com/user_management/${client}',
      '${client}',${quote(subject)},'session_reference',${mfa},${quote(name)},${quote(JSON.stringify(args))}::jsonb);rollback;`),
    );
  const report = '99740000-0000-4000-8000-000000000010';
  const appeal = '99740000-0000-4000-8000-000000000051';
  const stored = (kind: string, id: string) =>
    sql(
      `select reference from portal_reference_private.records where kind=${quote(kind)} and record_id=${quote(id)}::uuid`,
    );
  assert.equal(
    invoke('get_admin_report_case_v3', { p_report_id: report }).reference,
    stored('report', report),
  );
  const appealResult = invoke('get_admin_appeal_case_v1', { p_appeal_id: appeal });
  assert.equal(appealResult.reference, stored('appeal', appeal));
  assert.equal(appealResult.report_case.reference, stored('report', report));
  const args = {
    p_kind: 'suggestions',
    p_limit: 20,
    p_before_at: null,
    p_before_id: null,
    p_filter: 'all',
  };
  const result = invoke('get_admin_editorial_page_v1', args);
  assert.ok(result.items.length > 0);
  for (const item of result.items) assert.equal(item.reference, stored('suggestion', item.id));
  for (const [mfa, subject] of [
    [false, 'user_dev_1'],
    [true, 'unknown_employee'],
  ] as const)
    assert.throws(() => invoke('get_admin_report_case_v3', { p_report_id: report }, mfa, subject));
  for (const role of ['anon', 'authenticated', 'doji_employee', 'service_role', 'doji_business'])
    assert.equal(sql(`select has_function_privilege('${role}','${signature}','execute')`), 'f');
  assert.throws(() => sql(candidate.install), /./, 'Drift refuses repeated installation');
  sql(candidate.rollback);
  assert.equal(definition(), original);
  assert.equal(acl(), originalAcl);
  assert.equal(fingerprint(), before);
  assert.equal(invoke('get_admin_report_case_v3', { p_report_id: report }).reference, undefined);
  console.log(
    'PASS: stored report/appeal/submission references, authorization denial, unchanged member contracts/ACL and exact retaining rollback.',
  );
}
