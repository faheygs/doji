// Explicit owner-approved Staging monitoring update; fixed project, retaining rollback.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const [mode, workspace, evidence] = process.argv.slice(2);
assert.equal(process.argv.length, 5);
assert.ok(['preflight', 'validate', 'install', 'enable', 'verify'].includes(mode!));
assert.ok(workspace);
assert.ok(evidence);
const ref = 'ohrcupagdoilkwhecict';
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(
  JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref,
  ref,
);
function query(body: string): Record<string, unknown>[] {
  const directory = mkdtempSync(join(tmpdir(), 'doji-incident-query-')),
    file = join(directory, 'query.sql');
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
        cwd: resolve(import.meta.dirname, '..'),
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
      'Staging incident query failed; provider details suppressed. Inspect state before retrying.',
    );
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
}
const source = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const forward = source('supabase/overlays/platform_incidents_v1.sql');
const rollback = source('supabase/overlays/platform_incidents_v1.rollback.sql');
const fixture = source('supabase/tests/platform_incidents.sql');
const digest = (v: string) => createHash('sha256').update(v).digest('hex');
const hashes = {
  forward: digest(forward),
  rollback: digest(rollback),
  fixture: digest(fixture),
  runner: digest(source('scripts/qualify-platform-incidents-staging.mts')),
};
const fingerprint = `select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid)) from pg_proc
 where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,
 'portal_identity_private'::regnamespace,'platform_progress_private'::regnamespace)`;
const policies = `select md5(coalesce(string_agg(row_to_json(p)::text,'' order by p.oid),'')) from pg_policy p`;
const [current] = query(`begin read only;set local statement_timeout='8s';
 select to_regclass('platform_incidents_private.settings') is not null as installed,
 (select enabled and project_ref='${ref}' from employee_health_snapshot_private.settings) as staging_cache,
 (select enabled from platform_progress_private.settings) as progress_enabled,
 (select observed_at from employee_health_snapshot_private.snapshot) as observed_at,
 (${fingerprint}) as fingerprint,(${policies}) as policies;rollback;`);
assert.ok(current);
assert.equal(current.staging_cache, true);
assert.equal(current.progress_enabled, true);
const receipt = join(evidence, 'preflight.json');
if (mode === 'preflight') {
  assert.equal(current.installed, false, 'Never overwrite an existing installation');
  writeFileSync(receipt, JSON.stringify({ ref, hashes, ...current }, null, 2), { flag: 'wx' });
  writeFileSync(join(evidence, 'retaining-rollback.sql'), rollback, { flag: 'wx' });
  console.log(
    JSON.stringify({ installed: false, stagingCache: true, observedAt: current.observed_at }),
  );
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
    if (mode === 'install')
      assert.deepEqual(
        JSON.parse(readFileSync(join(evidence, 'validated.json'), 'utf8')).hashes,
        hashes,
      );
    const rehearsal =
      mode === 'validate'
        ? `${body(fixture)}${body(rollback)}
     do $$begin if exists(select 1 from pg_trigger where tgname='zz_platform_incidents_enrich')
      or not exists(select 1 from platform_incidents_private.incidents) then raise exception 'Retaining rollback failed';end if;end$$;`
        : '';
    query(`begin;set local search_path=public,extensions;${guard}${body(forward)}${rehearsal}${guard}
      ${mode === 'validate' ? 'rollback' : 'commit'};select true as complete;`);
    writeFileSync(
      join(evidence, mode === 'validate' ? 'validated.json' : 'installed.json'),
      JSON.stringify(
        { ref, hashes, at: new Date().toISOString(), memberContractsUnchanged: true },
        null,
        2,
      ),
      { flag: 'wx' },
    );
    console.log(
      mode === 'validate'
        ? 'PASS: Staging failure/recovery/permission/rollback rehearsal; all writes rolled back.'
        : 'PASS: installed disabled, existing contracts unchanged.',
    );
  } else {
    assert.equal(current.installed, true);
    assert.deepEqual(
      JSON.parse(readFileSync(join(evidence, 'installed.json'), 'utf8')).hashes,
      hashes,
    );
    if (mode === 'enable')
      query(`begin;set local lock_timeout='2s';set local statement_timeout='8s';${guard}
     update platform_incidents_private.settings set enabled=true;commit;select true as complete;`);
    const observed = query(`begin read only;set local statement_timeout='3s';select observed_at,
     workflows#>'{progress,details}' as details from employee_health_snapshot_private.snapshot;rollback;`);
    writeFileSync(
      join(evidence, 'verification.json'),
      JSON.stringify({ ref, hashes, observed, at: new Date().toISOString() }, null, 2),
    );
    console.log(JSON.stringify(observed));
  }
}
