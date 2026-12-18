// Explicit Staging-only diagnostics qualification. No member commands or app builds.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
const [mode, workspace, evidence] = process.argv.slice(2);
assert.equal(process.argv.length, 5);
assert.ok(['preflight', 'validate', 'install', 'verify'].includes(mode!));
assert.ok(workspace && evidence && isAbsolute(evidence));
const root = resolve(import.meta.dirname, '..'),
  ref = 'ohrcupagdoilkwhecict';
assert.ok(!resolve(evidence).toLowerCase().startsWith(root.toLowerCase()));
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(
  JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref,
  ref,
);
function query(body: string): Record<string, unknown>[] {
  const directory = mkdtempSync(join(tmpdir(), 'doji-submission-query-')),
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
        cwd: root,
        encoding: 'utf8',
        timeout: 45000,
        maxBuffer: 2e6,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    const result = JSON.parse(raw.slice(raw.indexOf('{')));
    assert.ok(Array.isArray(result.rows));
    return result.rows;
  } catch {
    throw Error(
      'Staging qualification failed; provider details suppressed. Inspect state before retrying.',
    );
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
}
const source = (name: string) => readFileSync(join(root, name), 'utf8').replaceAll('\r\n', '\n');
const forward = source('supabase/overlays/submission_reporting_v2.sql'),
  rollback = source('supabase/overlays/submission_reporting_v2.rollback.sql');
const fixture = source('supabase/tests/submission_reporting_v2.sql');
const hash = (v: string) => createHash('sha256').update(v).digest('hex');
const hashes = {
  forward: hash(forward),
  rollback: hash(rollback),
  fixture: hash(fixture),
  runner: hash(source('scripts/qualify-submission-reporting-staging.mts')),
};
// Only the approved diagnostic getter and new ingestion function are outside this invariant.
const fingerprint = `select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid)) from pg_proc
 where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,
 'portal_identity_private'::regnamespace,'mobile_workflow_private'::regnamespace)
 and proname not in ('get_mobile_workflow_counts_v1','record_submission_report_v2')`;
const policies = `select md5(coalesce(string_agg(row_to_json(p)::text,'' order by p.oid),'')) from pg_policy p`;
const [current] = query(`begin read only;set local statement_timeout='5s';select
 to_regnamespace('submission_reporting_private') is not null as installed,
 (select enabled and project_ref='${ref}' from employee_health_snapshot_private.settings) as staging_cache,
 (select enabled from mobile_workflow_private.settings) as capture,
 pg_database_size(current_database()) as database_bytes,(select count(*) from pg_stat_activity) as connections,
 (${fingerprint}) as contracts,(${policies}) as policies,
 md5(pg_get_functiondef('public.get_mobile_workflow_counts_v1()'::regprocedure)) as reader;rollback;`);
assert.ok(current);
assert.equal(current.staging_cache, true);
assert.equal(current.capture, true);
const baseline = join(evidence, 'preflight.json');
const body = (sql: string) =>
  sql
    .replace(/^begin;$/m, '')
    .replace(/^commit;$/m, '')
    .replace(/^rollback;$/m, '');
if (mode === 'preflight') {
  assert.equal(current.installed, false, 'Do not overwrite an installed schema');
  assert.ok(
    Number(current.database_bytes) < 250 * 1024 * 1024,
    'Review Free database capacity before installing',
  );
  writeFileSync(baseline, JSON.stringify({ ref, hashes, ...current }, null, 2), { flag: 'wx' });
  writeFileSync(join(evidence, 'retaining-rollback.sql'), rollback, { flag: 'wx' });
  console.log(
    JSON.stringify({
      installed: false,
      databaseBytes: current.database_bytes,
      connections: current.connections,
      memberContractsRecorded: true,
    }),
  );
} else {
  const before = JSON.parse(readFileSync(baseline, 'utf8'));
  assert.equal(before.ref, ref);
  assert.deepEqual(before.hashes, hashes);
  assert.equal(current.contracts, before.contracts);
  assert.equal(current.policies, before.policies);
  const guard = `do $$begin if (${fingerprint})<>'${before.contracts}' or (${policies})<>'${before.policies}' then raise exception 'Unrelated contract drift';end if;end$$;`;
  if (mode === 'validate' || mode === 'install') {
    assert.equal(current.installed, false);
    assert.equal(current.reader, before.reader);
    if (mode === 'install')
      assert.deepEqual(
        JSON.parse(readFileSync(join(evidence, 'validated.json'), 'utf8')).hashes,
        hashes,
      );
    const rehearsal =
      mode === 'validate'
        ? `${body(fixture)}${body(rollback)}
      do $$begin if md5(pg_get_functiondef('public.get_mobile_workflow_counts_v1()'::regprocedure))<>'${before.reader}'
       or exists(select 1 from submission_reporting_private.settings where enabled) then raise exception 'Rollback mismatch';end if;end$$;`
        : '';
    query(`begin;set local search_path=public,extensions;set local statement_timeout='8s';${guard}${body(forward)}${rehearsal}${guard}
      ${mode === 'install' ? 'update submission_reporting_private.settings set enabled=true;' : ''}
      select true as qualified;${mode === 'install' ? 'commit' : 'rollback'};`);
    writeFileSync(
      join(evidence, `${mode === 'install' ? 'installed' : 'validated'}.json`),
      JSON.stringify(
        { ref, hashes, at: new Date().toISOString(), memberContractsUnchanged: true },
        null,
        2,
      ),
      { flag: 'wx' },
    );
    console.log(
      mode === 'install'
        ? 'PASS: Staging capture enabled; member contracts unchanged.'
        : 'PASS: Staging rehearsal and retaining rollback; all fixture changes rolled back.',
    );
  } else {
    assert.equal(current.installed, true);
    const observed = query(`begin read only;set local statement_timeout='2s';select
      (select enabled from submission_reporting_private.settings) as enabled,
      (select count(*) from submission_reporting_private.history) as history_rows,
      (select count(*) from submission_reporting_private.receipts) as receipts,
      public.get_mobile_workflow_counts_v1()->'submission_history' as history;rollback;`);
    writeFileSync(
      join(evidence, `verification-${Date.now()}.json`),
      JSON.stringify({ ref, hashes, observed, at: new Date().toISOString() }, null, 2),
      { flag: 'wx' },
    );
    console.log(JSON.stringify(observed));
  }
}
