// Isolated, network-disabled database only; never accepts a hosted connection.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCleanRoom, installManagedSchemas, replay } from './database/clean-room.mts';
import { errorOutput } from './database/contracts.mts';
assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const read = (name: string) =>
  readFileSync(new URL(`../supabase/${name}`, import.meta.url), 'utf8');
const sql = (text: string) =>
  room.sql(`set role postgres;set search_path=public,extensions;${text}`);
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
    'mobile_workflow_counts_v1',
  ])
    sql(read(`overlays/${name}.sql`));
  sql(
    "update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict';",
  );
  const original = sql(
    "select pg_get_functiondef('public.get_mobile_workflow_counts_v1()'::regprocedure)",
  );
  sql(read('overlays/submission_reporting_v2.sql'));
  console.log(sql(read('tests/submission_reporting_v2.sql')));
  sql('update submission_reporting_private.settings set enabled=true;');
  const previous = sql("select pg_get_functiondef('public.record_submission_report_v2(uuid,jsonb)'::regprocedure)");
  sql(read('overlays/account_monitoring_v1.sql'));
  sql(read('tests/account_monitoring_v1.sql'));
  sql(read('overlays/account_monitoring_v1.rollback.sql'));
  assert.equal(sql("select pg_get_functiondef('public.record_submission_report_v2(uuid,jsonb)'::regprocedure)"), previous);
  console.log('PASS: account diagnostic capture, privacy, isolation, exact retry and retaining rollback');
  sql(read('overlays/submission_reporting_v2.rollback.sql'));
  assert.equal(
    sql("select pg_get_functiondef('public.get_mobile_workflow_counts_v1()'::regprocedure)"),
    original,
  );
  assert.equal(sql('select enabled from submission_reporting_private.settings'), 'f');
  assert.equal(sql('select count(*) from submission_reporting_private.history'), '1');
  console.log('PASS: exact reader rollback retains history; capture disabled');
} catch (error) {
  console.error(errorOutput(error, 'stderr'));
  throw error;
} finally {
  room.stop();
}
