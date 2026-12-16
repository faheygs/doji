// Explicit employee-only Staging upgrade; no configurable remote destination.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
assert.equal(process.argv.length, 4);
const mode = process.argv[2], workspace = resolve(process.argv[3]!);
assert.ok(mode === 'validate' || mode === 'install' || mode === 'verify');
const ref = 'ohrcupagdoilkwhecict';
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref, ref);
const root = resolve(import.meta.dirname, '..');
const source = readFileSync(join(root, 'supabase/overlays/employee_access_directory_v2.sql'), 'utf8').replaceAll('\r\n', '\n');
const rollback = readFileSync(join(root, 'supabase/overlays/employee_access_directory_v2.rollback.sql'), 'utf8').replaceAll('\r\n', '\n');
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
const signature = 'portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)';
const fingerprint = `select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid)) from pg_proc p
 where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace)
 and p.oid<>'${signature}'::regprocedure and not (p.pronamespace='portal_identity_private'::regnamespace and p.proname='employee_access_directory_v2')`;
function query(sql: string): Record<string, unknown> {
  const dir = mkdtempSync(join(tmpdir(), 'doji-directory-query-')), file = join(dir, 'query.sql');
  try {
    writeFileSync(file, sql, { flag: 'wx' });
    const output = execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', 'db', 'query', '--file', file,
      '--linked', '--workdir', workspace, '--output-format', 'json'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 45000 });
    const response = JSON.parse(output.slice(output.indexOf('{')));
    assert.ok(Array.isArray(response.rows) && response.rows.length === 1);
    return response.rows[0];
  } catch { throw Error('Staging directory qualification failed. Inspect state before retrying; provider output suppressed.'); }
  finally { unlinkSync(file); rmdirSync(dir); }
}
const snapshot = `select (${fingerprint}) as fingerprint,
 md5(pg_get_functiondef('${signature}'::regprocedure)) as rpc,
 (select proacl::text from pg_proc where oid='${signature}'::regprocedure) as acl,
 (select md5(string_agg(row_to_json(p)::text,'' order by p.oid)) from pg_policy p) as policies,
 (select md5(string_agg(c.oid::text||c.relowner::text||coalesce(c.relacl::text,''),'' order by c.oid)) from pg_class c
  where c.relnamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)) as grants,
 to_regprocedure('portal_identity_private.employee_access_directory_v2(jsonb)') is not null as installed;`;
const current = query(`begin read only;set local statement_timeout='8s';${snapshot}rollback;`);
const receipt = join(workspace, 'directory-v2-qualified.json');
const body = (value: string) => value.replace(/^begin;$/m, '').replace(/^commit;$/m, '');
if (mode === 'validate') {
  assert.equal(current.installed, false);
  const roundtrip = query(`begin;${body(source)}${body(rollback)}${snapshot}rollback;`);
  assert.deepEqual(roundtrip, current, 'Rollback must restore exact functions, grants and policies');
  writeFileSync(receipt, JSON.stringify({ ...current, ref, sourceHash: hash(source), rollbackHash: hash(rollback) }, null, 2), { flag: 'wx' });
  console.log('PASS: Staging search/group-save upgrade and rollback rehearsed; all changes rolled back.');
} else {
  const before = JSON.parse(readFileSync(receipt, 'utf8'));
  assert.equal(before.ref, ref); assert.equal(before.sourceHash, hash(source)); assert.equal(before.rollbackHash, hash(rollback));
  for (const key of ['fingerprint', 'acl', 'policies', 'grants']) assert.equal(current[key], before[key], `${key} drifted`);
  if (mode === 'install') {
    assert.equal(current.installed, false); assert.equal(current.rpc, before.rpc);
    const installed = query(`begin;set local lock_timeout='2s';set local statement_timeout='8s';
      do $$begin if (${fingerprint})<>'${before.fingerprint}' or md5(pg_get_functiondef('${signature}'::regprocedure))<>'${before.rpc}' then raise exception 'Contract drift';end if;end$$;
      ${body(source)}commit;${snapshot}`);
    assert.equal(installed.installed, true);
    for (const key of ['fingerprint', 'acl', 'policies', 'grants']) assert.equal(installed[key], before[key]);
    writeFileSync(join(workspace, 'directory-v2-installed.json'), JSON.stringify({ ...installed, ref, sourceHash: hash(source), at: new Date().toISOString() }, null, 2), { flag: 'wx' });
  } else {
    const installed = JSON.parse(readFileSync(join(workspace, 'directory-v2-installed.json'), 'utf8'));
    assert.equal(current.installed, true);
    assert.equal(installed.ref, ref); assert.equal(installed.sourceHash, hash(source));
    assert.equal(current.rpc, installed.rpc, 'Installed RPC drifted');
  }
  console.log('PASS: Staging directory upgrade installed; existing member functions, grants and policies unchanged.');
}
