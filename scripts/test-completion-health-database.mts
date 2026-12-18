// Network-disabled local regression. No hosted target or credentials accepted.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCleanRoom, installManagedSchemas, replay } from './database/clean-room.mts';
import { errorOutput } from './database/contracts.mts';
assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const read = (name: string) =>
  readFileSync(new URL(`../supabase/${name}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const sql = (source: string) =>
  room.sql(`set role postgres;set search_path=public,extensions;${source}`);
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
    'member_first_doji_v1.indexes',
    'member_first_doji_v1',
    'first_doji_badges_v1',
  ])
    sql(read(`overlays/${name}.sql`));
  sql(read('overlays/sparks_economy_v2.sql') + read('overlays/sparks_economy_v2.bindings.sql'));
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid))
   from pg_proc where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,
   'storage'::regnamespace,'portal_identity_private'::regnamespace,'sparks_economy_v2_private'::regnamespace)`);
  const before = fingerprint();
  sql(read('overlays/platform_completion_health_v1.sql'));
  console.log(sql(read('tests/platform_completion_health.sql')));
  sql(read('overlays/platform_completion_investigation_v1.sql'));
  sql(read('overlays/platform_completion_investigation_v1.reader.sql'));
  const setup = read('tests/platform_completion_health.sql').split('savepoint healthy;')[0]!;
  console.log(sql(setup + read('tests/platform_completion_investigation.sql')));
  console.log(sql(read('tests/platform_completion_health.sql').replace('begin;', 'begin;update platform_completion_investigation_private.settings set enabled=true;')));
  sql(read('overlays/platform_completion_investigation_v1.rollback.sql'));
  assert.equal(sql('select enabled from platform_completion_investigation_private.settings'), 'f');
  assert.equal(sql("select count(*) from pg_trigger where tgname='zzzz_completion_investigation'"), '0');
  assert.equal(sql("select pg_get_functiondef('platform_completion_private.read_v1(timestamptz)'::regprocedure)=original_read from platform_completion_investigation_private.settings"), 't');
  console.log(sql(read('tests/sparks_economy_v2.sql')));
  assert.equal(fingerprint(), before, 'Member, reward and employee contracts unchanged');
  sql(
    'insert into platform_completion_private.last_check values(true,gen_random_uuid(),now(),null)',
  );
  sql(read('overlays/platform_completion_health_v1.rollback.sql'));
  assert.equal(sql('select count(*) from platform_completion_private.last_check'), '1');
  assert.equal(sql('select enabled from platform_completion_private.settings'), 'f');
  assert.equal(
    sql("select count(*) from pg_trigger where tgname='zzz_platform_completion_enrich'"),
    '0',
  );
  assert.equal(fingerprint(), before);
  console.log('PASS: retaining rollback and unchanged reward calculation regression');
} catch (error) {
  console.error(errorOutput(error, 'stderr'));
  throw error;
} finally {
  room.stop();
}
