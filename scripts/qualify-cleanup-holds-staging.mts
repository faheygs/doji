// Explicitly approved Staging monitoring correction; no worker or member deployment.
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
  const directory = mkdtempSync(join(tmpdir(), 'doji-cleanup-hold-query-'));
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
const forward = source('supabase/overlays/platform_cleanup_holds_v1.sql');
const rollback = source('supabase/overlays/platform_cleanup_holds_v1.rollback.sql');
const fixture = source('supabase/tests/platform_cleanup_holds.sql');
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const hashes = {
  forward: digest(forward),
  rollback: digest(rollback),
  fixture: digest(fixture),
  runner: digest(source('scripts/qualify-cleanup-holds-staging.mts')),
};
const selected = `oid in ('platform_progress_private.cleanup_v1()'::regprocedure,
 'platform_incidents_private.capture_v1(jsonb,timestamptz)'::regprocedure)`;
const fingerprint = `select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid))
 from pg_proc where prokind='f' and not (${selected}) and pronamespace in
 ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace,
 'report_evidence_private'::regnamespace,'platform_progress_private'::regnamespace,'platform_incidents_private'::regnamespace)`;
const monitoring = `select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid)) from pg_proc where ${selected}`;
const policies = `select md5(coalesce(string_agg(row_to_json(p)::text,'' order by p.oid),'')) from pg_policy p`;
const [current] = query(`begin read only;set local statement_timeout='8s';select
 to_regclass('platform_cleanup_holds_private.rollback_definitions') is not null as installed,
 (select enabled and project_ref='${ref}' from employee_health_snapshot_private.settings) as staging_cache,
 (${fingerprint}) as fingerprint,(${monitoring}) as monitoring,(${policies}) as policies;rollback;`);
assert.ok(current);
assert.equal(current.staging_cache, true);
const receipt = join(evidence, 'preflight.json');
if (mode === 'preflight') {
  assert.equal(current.installed, false, 'Never overwrite an existing installation');
  writeFileSync(receipt, JSON.stringify({ ref, hashes, ...current }, null, 2), { flag: 'wx' });
  writeFileSync(join(evidence, 'retaining-rollback.sql'), rollback, { flag: 'wx' });
  console.log('PASS: fixed Staging binding, existing contracts fingerprinted.');
} else {
  const before = JSON.parse(readFileSync(receipt, 'utf8'));
  assert.equal(before.ref, ref);
  assert.deepEqual(before.hashes, hashes);
  assert.equal(current.fingerprint, before.fingerprint, 'Existing contracts drifted');
  assert.equal(current.policies, before.policies, 'Existing policies drifted');
  const guard = `do $$begin if (${fingerprint})<>'${before.fingerprint}' or (${policies})<>'${before.policies}'
   or not exists(select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref='${ref}')
   then raise exception 'Staging preflight drift';end if;end$$;`;
  const body = (sql: string) =>
    sql
      .replace(/^begin;$/m, '')
      .replace(/^commit;$/m, '')
      .replace(/^rollback;$/m, '');
  if (mode === 'validate' || mode === 'install') {
    assert.equal(current.installed, false);
    assert.equal(current.monitoring, before.monitoring, 'Monitoring baseline drifted');
    if (mode === 'install')
      assert.deepEqual(
        JSON.parse(readFileSync(join(evidence, 'validated.json'), 'utf8')).hashes,
        hashes,
      );
    const rehearsal =
      mode === 'validate'
        ? `${body(fixture)}${body(rollback)}
      do $$begin if (${monitoring})<>'${before.monitoring}' then raise exception 'Exact rollback failed';end if;end$$;`
        : '';
    const result =
      query(`begin;set local search_path=public,extensions;set local statement_timeout='8s';${guard}
      do $$begin if (${monitoring})<>'${before.monitoring}' then raise exception 'Monitoring drift';end if;end$$;
      ${body(forward)}${rehearsal}${guard}
      select (${monitoring}) as monitoring;${mode === 'validate' ? 'rollback' : 'commit'};`);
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
        ? 'PASS: Staging rehearsal and exact rollback; all test writes rolled back.'
        : 'PASS: monitoring correction installed; existing contracts unchanged.',
    );
  } else {
    assert.equal(current.installed, true);
    const installed = JSON.parse(readFileSync(join(evidence, 'installed.json'), 'utf8'));
    assert.deepEqual(installed.hashes, hashes);
    assert.equal(current.monitoring, installed.result[0].monitoring);
    const observed = query(`begin read only;set local statement_timeout='3s';select observed_at,
      workflows#>'{progress,cleanup}' as cleanup,
      workflows#>'{progress,details,media_wait_until}' as media_wait_until
      from employee_health_snapshot_private.snapshot;rollback;`);
    writeFileSync(
      join(evidence, 'verification.json'),
      JSON.stringify({ ref, hashes, observed, at: new Date().toISOString() }, null, 2),
    );
    console.log(JSON.stringify(observed));
  }
}
