// Network-disabled, owned local database only. No hosted arguments or credentials.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCleanRoom, installManagedSchemas, replay } from './database/clean-room.mts';
import { errorOutput } from './database/contracts.mts';
assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const read = (file: string) =>
  readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const sql = (body: string) =>
  room.sql(`set role postgres;set search_path=public,extensions;${body}`);
try {
  await room.start();
  installManagedSchemas(room);
  await replay(room);
  for (const name of [
    'business_applications_v1',
    'portal_identity_registry_v1',
    'employee_session_store_v1',
    'portal_employee_actors_v1',
    'portal_identity_employee_rpc_v1',
    'workflow_health_v1',
    'employee_health_snapshot_v1',
    'moderation_media_ledger_v1',
    'moderation_media_restoration_v1',
    'moderation_media_cleanup_v1',
    'report_evidence_preservation_v1',
    'doji_readiness_v1',
  ])
    sql(read(`supabase/overlays/${name}.sql`));
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid))
    from pg_proc where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace);`);
  const before = fingerprint();
  sql(read('supabase/overlays/platform_progress_v1.sql'));
  console.log(sql(read('supabase/tests/platform_progress.sql')));
  assert.equal(fingerprint(), before, 'Existing member and employee functions/grants unchanged');
  sql(read('supabase/overlays/platform_incidents_v1.sql'));
  console.log(sql(read('supabase/tests/platform_incidents.sql')));
  assert.equal(fingerprint(), before, 'Incident collection preserves existing contracts');
  sql(
    "update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict'",
  );
  const monitoringBefore =
    sql(`select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid))
    from pg_proc where prokind='f' and pronamespace in ('platform_progress_private'::regnamespace,'platform_incidents_private'::regnamespace)`);
  sql(read('supabase/overlays/platform_cleanup_holds_v1.sql'));
  console.log(sql(read('supabase/tests/platform_cleanup_holds.sql')));
  assert.equal(fingerprint(), before, 'Hold classification preserves member and cleanup commands');
  sql(read('supabase/overlays/platform_cleanup_holds_v1.rollback.sql'));
  assert.equal(
    sql(`select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid))
    from pg_proc where prokind='f' and pronamespace in ('platform_progress_private'::regnamespace,'platform_incidents_private'::regnamespace)`),
    monitoringBefore,
  );
  sql(
    "insert into platform_incidents_private.incidents(signal,reason,opened_at,last_observed_at) values('cleanup_run','cleanup_failed',now(),now())",
  );
  sql(read('supabase/overlays/platform_incidents_v1.rollback.sql'));
  assert.equal(
    sql('select count(*) from platform_incidents_private.incidents'),
    '1',
    'Rollback retains evidence',
  );
  assert.equal(
    sql("select count(*) from pg_trigger where tgname='zz_platform_incidents_enrich'"),
    '0',
  );
  sql(read('supabase/overlays/platform_progress_v1.rollback.sql'));
  assert.equal(sql('select enabled from platform_progress_private.settings'), 'f');
  assert.equal(sql("select count(*) from pg_trigger where tgname='platform_progress_enrich'"), '0');
  assert.equal(fingerprint(), before);
  console.log('PASS: retaining rollback, original functions and permissions unchanged');
} catch (error) {
  console.error(errorOutput(error, 'stderr'));
  throw error;
} finally {
  room.stop();
}
