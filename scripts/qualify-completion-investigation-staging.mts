// Explicit Staging-only monitoring qualification; no member commands or builds.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';

const [mode, workspace, evidence] = process.argv.slice(2);
assert.equal(process.argv.length, 5);
assert.ok(['preflight', 'validate', 'install', 'verify'].includes(mode!));
assert.ok(workspace && evidence && isAbsolute(evidence));
const root = resolve(import.meta.dirname, '..');
assert.ok(!resolve(evidence).toLowerCase().startsWith(root.toLowerCase()));
const ref = 'ohrcupagdoilkwhecict';
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(
  JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref,
  ref,
);
function query(body: string): Record<string, unknown>[] {
  const directory = mkdtempSync(join(tmpdir(), 'doji-completion-investigation-query-'));
  const file = join(directory, 'query.sql');
  try {
    writeFileSync(file, body, { flag: 'wx' });
    const raw = execFileSync(
      process.execPath,
      [
        'node_modules/supabase/dist/supabase.js',
        'db',
        'query',
        '--file',
        file,
        '--linked',
        '--workdir',
        workspace!,
        '--output-format',
        'json',
      ],
      {
        cwd: root,
        encoding: 'utf8',
        timeout: 45000,
        maxBuffer: 2e6,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    const result: unknown = JSON.parse(raw.slice(raw.indexOf('{')));
    assert.ok(
      result && typeof result === 'object' && 'rows' in result && Array.isArray(result.rows),
    );
    return result.rows as Record<string, unknown>[];
  } catch {
    throw Error(
      'Staging monitoring query failed; provider details suppressed. Inspect state before retrying.',
    );
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
}
const source = (path: string) => readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n');
const forward = source('supabase/overlays/platform_completion_investigation_v1.sql') + source('supabase/overlays/platform_completion_investigation_v1.reader.sql');
const rollback = source('supabase/overlays/platform_completion_investigation_v1.rollback.sql');
const setup = source('supabase/tests/platform_completion_health.sql').split('savepoint healthy;')[0]!;
const fixture = setup.replace('set local statement_timeout', 'update platform_completion_private.settings set enabled=false;\nset local statement_timeout') + source('supabase/tests/platform_completion_investigation.sql');
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const hashes = {
  forward: digest(forward),
  rollback: digest(rollback),
  fixture: digest(fixture),
  runner: digest(source('scripts/qualify-completion-investigation-staging.mts')),
};
const fingerprint = `select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid))
 from pg_proc where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,
 'storage'::regnamespace,'portal_identity_private'::regnamespace,'sparks_economy_v2_private'::regnamespace,
 'employee_health_snapshot_private'::regnamespace,'platform_progress_private'::regnamespace,'platform_incidents_private'::regnamespace)`;
const policies = `select md5(coalesce(string_agg(row_to_json(p)::text,'' order by p.oid),'')) from pg_policy p`;
const [current] = query(`begin read only;set local statement_timeout='5s';select
 to_regnamespace('platform_completion_investigation_private') is not null as installed,
 (select enabled and project_ref='${ref}' from employee_health_snapshot_private.settings) as staging_cache,
 (select enabled_from from sparks_economy_v2_private.settings) as economy_from,
 pg_get_functiondef('platform_completion_private.read_v1(timestamptz)'::regprocedure) as original_read,
 pg_database_size(current_database()) as database_bytes,(select count(*) from pg_stat_activity) as connections,
 (${fingerprint}) as fingerprint,(${policies}) as policies;rollback;`);
assert.ok(current);
assert.equal(current.staging_cache, true);
const receipt = join(evidence, 'preflight.json');
if (mode === 'preflight') {
  assert.equal(current.installed, false, 'Never overwrite an existing installation');
  writeFileSync(receipt, JSON.stringify({ ref, hashes, ...current }, null, 2), { flag: 'wx' });
  writeFileSync(join(evidence, 'retaining-rollback.sql'), rollback, { flag: 'wx' });
  console.log('PASS: Staging binding, capacity, active policy and existing contracts recorded.');
} else {
  const before = JSON.parse(readFileSync(receipt, 'utf8'));
  if (mode === 'validate' || mode === 'install') assert.equal(current.original_read, before.original_read);
  assert.equal(before.ref, ref);
  assert.deepEqual(before.hashes, hashes);
  assert.equal(current.fingerprint, before.fingerprint, 'Existing contracts drifted');
  assert.equal(current.policies, before.policies, 'Existing permissions drifted');
  assert.equal(current.economy_from, before.economy_from, 'Reward policy activation changed');
  const guard = `do $$begin if (${fingerprint})<>'${before.fingerprint}' or (${policies})<>'${before.policies}'
   or not exists(select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref='${ref}')
   then raise exception 'Staging preflight drift';end if;end$$;`;
  const body = (sql: string) =>
    sql
      .replace(/^begin;$/gm, '')
      .replace(/^commit;$/gm, '')
      .replace(/^rollback;$/gm, '');
  if (mode === 'validate' || mode === 'install') {
    assert.equal(current.installed, false);
    if (mode === 'install')
      assert.deepEqual(
        JSON.parse(readFileSync(join(evidence, 'validated.json'), 'utf8')).hashes,
        hashes,
      );
    const rehearsal =
      mode === 'validate'
        ? `update platform_completion_investigation_private.settings set enabled=true;
      create temporary table investigation_cost(data jsonb);
      do $$declare plan json;begin
       execute 'explain(analyze,buffers,format json) select platform_completion_private.read_v1(clock_timestamp())' into plan;
       insert into investigation_cost values(plan);
      end$$;
      update platform_completion_investigation_private.settings set enabled=false;
      ${body(fixture)}${body(rollback)}
      do $$begin if exists(select 1 from pg_trigger where tgname='zzzz_completion_investigation')
       or exists(select 1 from platform_completion_investigation_private.settings where enabled)
       then raise exception 'Retaining rollback failed';end if;end$$;`
        : '';
    const result =
      query(`begin;set local search_path=public,extensions;set local statement_timeout='8s';${guard}
      ${body(forward)}${rehearsal}${guard}
      ${mode === 'install' ? 'update platform_completion_investigation_private.settings set enabled=true;' : ''}
      select (${fingerprint}) as fingerprint, ${mode === 'validate' ? '(select data from investigation_cost)' : 'null'} as cost;
      ${mode === 'validate' ? 'rollback' : 'commit'};`);
    writeFileSync(
      join(evidence, mode === 'validate' ? 'validated.json' : 'installed.json'),
      JSON.stringify(
        { ref, hashes, result, at: new Date().toISOString(), existingContractsUnchanged: true },
        null,
        2,
      ),
      { flag: 'wx' },
    );
    console.log(
      mode === 'validate'
        ? 'PASS: Staging rehearsal and retaining rollback; every fixture change rolled back.'
        : 'PASS: Staging investigation enabled; reward and member contracts unchanged.',
    );
  } else {
    assert.equal(current.installed, true);
    assert.deepEqual(
      JSON.parse(readFileSync(join(evidence, 'installed.json'), 'utf8')).hashes,
      hashes,
    );
    const observed = query(`begin read only;set local statement_timeout='1500ms';select observed_at,
     workflows->'completion' as completion, workflows->'completion_investigation' as investigation from employee_health_snapshot_private.snapshot;rollback;`);
    writeFileSync(
      join(evidence, 'verification.json'),
      JSON.stringify({ ref, hashes, observed, at: new Date().toISOString() }, null, 2),
    );
    console.log(JSON.stringify(observed.map((row) => ({ observed_at: row.observed_at, completionAvailable: !!row.completion, investigationAvailable: !!row.investigation }))));
  }
}
