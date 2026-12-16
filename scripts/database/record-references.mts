// Runs only inside the caller's owned, network-disabled clean room.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { source } from './integration.mts';
import { engine } from './config.mts';
import type { TestRoom } from './contracts.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';
import { buildRecordReferenceDevelopment } from '../build-record-reference-development.mts';
type Result = { ok: boolean; result?: unknown };
export async function verifyRecordReferences(
  room: TestRoom,
  call: (actor: string, name: string, args: Record<string, unknown>) => Result,
) {
  room.inspect();
  const sql = (s: string) => room.sql('set role postgres;' + s);
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)`);
  const before = fingerprint();
  const sourceRows = () =>
    sql(`select md5(string_agg(to_jsonb(r)::text,'' order by id)) from public.reports r`);
  const reports = sourceRows();
  sql(source('supabase/overlays/portal_record_references_v1.sql'));
  const original = JSON.parse(
    sql(
      "select to_json(pg_get_functiondef('admin_development_private.invoke_v1(text,uuid,text,jsonb,uuid)'::regprocedure))",
    ),
  ) as string;
  const install = buildRecordReferenceDevelopment(original);
  sql(install);
  assert.throws(() => sql(install), 'Dispatcher guard rejects repeated installation');
  sql('select portal_reference_private.backfill()');
  assert.equal(
    sql('select portal_reference_private.backfill()'),
    '0',
    'Backfill replay retains references',
  );
  assert.equal(sourceRows(), reports, 'Backfill never rewrites report content or identity');
  const refs = () =>
    sql(
      'select jsonb_agg(to_jsonb(r) order by kind,record_id) from portal_reference_private.records r',
    );
  const baseline = refs();
  const args = {
    p_kind: 'report',
    p_filter: 'all',
    p_state: 'all',
    p_limit: 20,
    p_after_at: null,
    p_after_key: null,
  };
  const raw = call(staff(1), 'get_admin_staff_work_page_conversation_v1', args);
  assert.equal(raw.ok, true);
  sql('update portal_reference_private.settings set enabled=true');
  const page = call(staff(1), 'get_admin_staff_work_page_conversation_v1', args);
  assert.equal(page.ok, true);
  const rows = (page.result as { items: { id: string; reference: string }[] }).items;
  assert.ok(rows.length > 0);
  rows.forEach((r) => assert.match(r.reference, /^RPT-[0-9]{4,19}$/));
  const strip = (value: unknown) => {
    const page = value as { items: Record<string, unknown>[] };
    return {
      ...page,
      items: page.items.map(({ reference, ...rest }) => {
        void reference;
        return rest;
      }),
    };
  };
  assert.deepEqual(
    strip(page.result),
    raw.result,
    'Projection preserves authorized rows and pagination',
  );
  assert.deepEqual(
    call(staff(1), 'get_admin_staff_work_page_conversation_v1', args),
    page,
    'Reload is stable',
  );
  assert.equal(refs(), baseline, 'Reads never allocate or rewrite references');
  const reportId = '99010000-0000-4000-8000-000000000010';
  const detail = call(staff(1), 'get_admin_report_case_v3', { p_report_id: reportId });
  assert.equal(detail.ok, true);
  assert.equal(
    (detail.result as { reference: string }).reference,
    sql(
      `select reference from portal_reference_private.records where kind='report' and record_id='${reportId}'`,
    ),
  );
  assert.equal(
    call(staff(2), 'get_admin_report_case_v3', { p_report_id: reportId }).ok,
    false,
    'Restricted authorization still denies',
  );
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'doji_employee',
    'doji_staging_development',
  ]) {
    assert.equal(
      sql(`select has_schema_privilege('${role}','portal_reference_private','USAGE')`),
      'f',
    );
    assert.equal(
      sql(
        `select has_function_privilege('${role}','portal_reference_private.project(text,jsonb,jsonb)','EXECUTE')`,
      ),
      'f',
    );
  }
  const newId = '99220000-0000-4000-8000-000000000001';
  sql(`insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
 select '${newId}',reporter_id,reported_user_id,target_kind,reason,reason_detail,'Synthetic reference trigger test'
 from public.reports where id='${reportId}';`);
  assert.match(
    sql(
      `select reference from portal_reference_private.records where kind='report' and record_id='${newId}'`,
    ),
    /^RPT-/,
  );
  room.inspect();
  const shared = '99220000-0000-4000-8000-000000000002';
  await Promise.all(
    Array.from({ length: 8 }, () =>
      promisify(execFile)(
        engine,
        [
          'exec',
          room.name,
          'psql',
          '-X',
          '-qAt',
          '-U',
          'supabase_admin',
          '-d',
          'postgres',
          '-v',
          'ON_ERROR_STOP=1',
          '-c',
          `insert into portal_reference_private.records(kind,record_id) values('report','${shared}') on conflict(kind,record_id) do nothing;`,
        ],
        { timeout: 15000, encoding: 'utf8' },
      ),
    ),
  );
  assert.equal(
    sql(`select count(*) from portal_reference_private.records where record_id='${shared}'`),
    '1',
    'Concurrent replay maps once',
  );
  assert.equal(
    sql('select count(*)=count(distinct reference) from portal_reference_private.records'),
    't',
  );
  const retained = refs();
  sql(source('supabase/overlays/portal_record_references_v1.rollback.sql'));
  assert.equal(refs(), retained, 'Rollback retains issued identities');
  const disabled = call(staff(1), 'get_admin_staff_work_page_conversation_v1', args).result;
  assert.deepEqual(strip(disabled), disabled, 'Rollback removes reference projection');
  sql(`insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes)
 select md5('reference-batch-'||n)::uuid,r.reporter_id,r.reported_user_id,r.target_kind,r.reason,r.reason_detail,
 'Synthetic bounded backfill test' from public.reports r cross join generate_series(1,501) n where r.id='${reportId}'`);
  assert.equal(refs(), retained, 'Disabled triggers do not allocate');
  assert.equal(sql('select portal_reference_private.backfill()'), '500');
  assert.equal(sql('select portal_reference_private.backfill()'), '1');
  assert.equal(sql('select portal_reference_private.backfill()'), '0');
  const retainedRows = JSON.parse(retained) as {
    kind: string;
    record_id: string;
    reference: string;
  }[];
  for (const r of retainedRows)
    assert.equal(
      sql(`select reference from portal_reference_private.records
 where kind='${r.kind}' and record_id='${r.record_id}'`),
      r.reference,
      'Reactivation never renumbers',
    );
  sql('update portal_reference_private.settings set enabled=true');
  const appeal = '99220000-0000-4000-8000-000000000099';
  sql(`insert into portal_reference_private.records(kind,record_id) values('appeal','${appeal}')`);
  const envelope = JSON.stringify({ appeal: { id: appeal }, report_case: { id: reportId } });
  const projected = JSON.parse(
    sql(`select portal_reference_private.project('get_admin_appeal_case_v1','{}','${envelope}')`),
  );
  assert.match(projected.reference, /^APL-/);
  assert.match(projected.report_case.reference, /^RPT-/);
  assert.equal(
    fingerprint(),
    before,
    'Existing member/public function definitions and grants unchanged',
  );
  console.log(
    'PASS: readable references, stable replay, concurrent uniqueness, authorization, source identity, retained rollback',
  );
}
