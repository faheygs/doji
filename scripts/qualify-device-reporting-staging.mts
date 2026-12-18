// Explicit Staging-only observation gates. Never alters member commands or permissions.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';

const [mode, workspace, evidence] = process.argv.slice(2);
assert.equal(process.argv.length, 5);
assert.ok(['preflight', 'enable', 'disable', 'verify'].includes(mode!));
assert.ok(workspace && evidence && isAbsolute(evidence));
const root = resolve(import.meta.dirname, '..');
assert.ok(!resolve(evidence).toLowerCase().startsWith(root.toLowerCase()));
const ref = 'ohrcupagdoilkwhecict';
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(
  JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref,
  ref,
);
function cli(args: string[]): string {
  try {
    return execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', ...args], {
      cwd: root,
      encoding: 'utf8',
      timeout: 45000,
      maxBuffer: 2e6,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    throw Error('Staging operation failed; provider output suppressed. Inspect before retrying.');
  }
}
function query(sql: string): Record<string, unknown>[] {
  const directory = mkdtempSync(join(tmpdir(), 'doji-device-query-'));
  const path = join(directory, 'query.sql');
  try {
    writeFileSync(path, sql, { flag: 'wx' });
    const raw = cli([
      'db',
      'query',
      '--file',
      path,
      '--linked',
      '--workdir',
      workspace!,
      '--output-format',
      'json',
    ]);
    const result = JSON.parse(raw.slice(raw.indexOf('{'))) as { rows: Record<string, unknown>[] };
    assert.ok(Array.isArray(result.rows));
    return result.rows;
  } finally {
    unlinkSync(path);
    rmdirSync(directory);
  }
}
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
function edgeGate() {
  const values = JSON.parse(cli(['secrets', 'list', '--project-ref', ref, '-o', 'json'])) as {
    name: string;
    value: string;
  }[];
  assert.ok(Array.isArray(values));
  assert.equal(values.find((v) => v.name === 'DOJI_ENVIRONMENT')?.value, hash('staging'));
  const value = values.find((v) => v.name === 'MOBILE_WORKFLOW_REPORTING_ENABLED')?.value;
  assert.ok(value === hash('true') || value === hash('false'), 'Unknown reporting gate');
  return value === hash('true');
}
const fingerprint = `select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid))
 from pg_proc where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,
 'storage'::regnamespace,'portal_identity_private'::regnamespace,'mobile_workflow_private'::regnamespace)`;
function snapshot(): Record<string, unknown> & { edge_enabled: boolean } {
  const [row] = query(`begin read only;set local statement_timeout='8s';select
    (select enabled from mobile_workflow_private.settings where id) as sql_enabled,
    (${fingerprint}) as contracts,
    (select md5(coalesce(string_agg(row_to_json(p)::text,'' order by p.oid),'')) from pg_policy p) as policies,
    (select count(*) from mobile_workflow_private.hours) as hour_rows,
    (select count(*) from mobile_workflow_private.admission) as admission_rows,
    pg_database_size(current_database()) as database_bytes,
    (select count(*) from pg_stat_activity) as connections,
    public.get_mobile_workflow_counts_v1() as observations;rollback;`);
  assert.ok(row);
  return { ...row, edge_enabled: edgeGate() };
}
const baselinePath = join(evidence, 'preflight.json');
if (mode === 'preflight') {
  const current = snapshot();
  assert.equal(current.edge_enabled, false);
  assert.equal(current.sql_enabled, false);
  writeFileSync(baselinePath, JSON.stringify({ ref, ...current }, null, 2), { flag: 'wx' });
  console.log(JSON.stringify(current));
} else {
  const before = JSON.parse(readFileSync(baselinePath, 'utf8')) as Record<string, unknown>;
  assert.equal(before.ref, ref);
  const current = snapshot();
  assert.equal(current.contracts, before.contracts);
  assert.equal(current.policies, before.policies);
  if (mode === 'enable') {
    assert.equal(current.sql_enabled, false);
    assert.equal(current.edge_enabled, false);
    query(`begin;set local lock_timeout='2s';set local statement_timeout='5s';
      update mobile_workflow_private.settings set enabled=true where id and not enabled;commit;`);
    // Only a non-secret reporting flag changes; no credentials or other bindings are rewritten.
    cli(['secrets', 'set', 'MOBILE_WORKFLOW_REPORTING_ENABLED=true', '--project-ref', ref]);
  } else if (mode === 'disable') {
    cli(['secrets', 'set', 'MOBILE_WORKFLOW_REPORTING_ENABLED=false', '--project-ref', ref]);
    query(`begin;set local lock_timeout='2s';set local statement_timeout='5s';
      update mobile_workflow_private.settings set enabled=false where id;commit;`);
  }
  const after = snapshot();
  assert.equal(after.contracts, before.contracts);
  assert.equal(after.policies, before.policies);
  if (mode !== 'verify') {
    assert.equal(after.edge_enabled, mode === 'enable');
    assert.equal(after.sql_enabled, mode === 'enable');
  }
  writeFileSync(
    join(evidence, `${mode}-${Date.now()}.json`),
    JSON.stringify({ ref, ...after }, null, 2),
    { flag: 'wx' },
  );
  console.log(JSON.stringify(after));
}
