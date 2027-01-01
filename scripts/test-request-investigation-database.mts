// Owned network-disabled database; no hosted credentials or external requests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCleanRoom, installManagedSchemas, replay } from './database/clean-room.mts';
import { errorOutput } from './database/contracts.mts';
assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const sql = (body: string) => room.sql(`set role postgres;set search_path=public,extensions;${body}`);
try {
  await room.start(); installManagedSchemas(room); await replay(room);
  for (const name of ['business_applications_v1', 'portal_identity_registry_v1', 'employee_session_store_v1', 'portal_employee_actors_v1', 'portal_identity_employee_rpc_v1', 'workflow_health_v1', 'employee_health_snapshot_v1'])
    sql(read(`supabase/overlays/${name}.sql`));
  const fingerprint = () => sql("select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid)) from pg_proc where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace) and proname<>'record_request_investigation_v1'");
  const before = fingerprint();
  sql(read('supabase/overlays/request_investigation_v1.sql'));
  console.log(sql(read('supabase/tests/request_investigation.sql')));
  assert.equal(fingerprint(), before, 'Existing auth/member/employee contracts unchanged');
  sql("insert into request_investigation_private.states values('reads','feed','failure',now(),now(),null,'{}',null)");
  sql(read('supabase/overlays/request_investigation_v1.rollback.sql'));
  assert.equal(sql('select enabled from request_investigation_private.settings'), 'f');
  assert.equal(sql('select count(*) from request_investigation_private.states'), '1');
  assert.equal(sql("select count(*) from pg_trigger where tgname='zzzz_request_investigation_enrich'"), '0');
  assert.equal(fingerprint(), before);
  console.log('PASS: isolated request investigation, unchanged member contracts and retaining rollback');
} catch (error) { console.error(errorOutput(error, 'stderr')); throw error; } finally { room.stop(); }
