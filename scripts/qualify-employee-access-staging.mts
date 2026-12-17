// Explicit employee-only Staging qualification. Never accepts a project override.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
assert.equal(process.argv.length, 4, 'Expected mode and captured Staging workspace');
const mode = process.argv[2], workspace = resolve(process.argv[3]!);
assert.ok(['preflight', 'validate', 'install', 'enable', 'verify', 'seed', 'exercise'].includes(mode ?? ''));
assert.ok(isAbsolute(process.argv[3]!));
const ref = 'ohrcupagdoilkwhecict';
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref, ref);
const source = readFileSync(new URL('../supabase/overlays/employee_access_v1.sql', import.meta.url), 'utf8');
const rollback = readFileSync(new URL('../supabase/overlays/employee_access_v1.rollback.sql', import.meta.url), 'utf8');
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const sourceHash = digest(source), rollbackHash = digest(rollback);
const functions = ['employee_access_hint_v1', 'employee_access_replace_v1', 'employee_group_replace_v1', 'employee_access_snapshot_v1', 'employee_access_rpc_v1'];
const sig = 'portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)';
const fingerprint = `select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace)
 and not (p.pronamespace='portal_identity_private'::regnamespace and p.proname=any(array[${functions.map(n => `'${n}'`).join(',')}]))`;
const policies = `select md5(coalesce(string_agg(row_to_json(p)::text,'' order by p.oid),'')) from pg_policy p`;
const grants = `select md5(string_agg(c.oid::text||c.relowner::text||coalesce(c.relacl::text,''),'' order by c.oid)) from pg_class c
 where c.relnamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)`;
function query(body: string): Record<string, unknown>[] {
  const directory = mkdtempSync(join(tmpdir(), 'doji-access-query-')), file = join(directory, 'query.sql');
  try {
    writeFileSync(file, body, { flag: 'wx' });
    const raw = execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', 'db', 'query', '--file', file,
      '--linked', '--workdir', workspace, '--output-format', 'json'], {
      cwd: resolve(import.meta.dirname, '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 45000, maxBuffer: 2e6,
    });
    const response: unknown = JSON.parse(raw.slice(raw.indexOf('{')));
    assert.ok(response && typeof response === 'object' && 'rows' in response && Array.isArray(response.rows));
    return response.rows as Record<string, unknown>[];
  } catch (error) {
    const output = error && typeof error === 'object' && 'stderr' in error ? String(error.stderr) + ('stdout' in error ? String(error.stdout) : '') : '';
    const code = output.match(/"code"\s*:\s*"([A-Za-z0-9_-]{1,80})"/)?.[1] ?? 'Unavailable';
    const categories = ['permission', 'syntax', 'transaction', 'read-only', 'confirmation', '--yes', 'DDL', 'write', 'timeout', 'drift', 'schema', 'role', 'statement', 'multiple', 'unsupported'].filter(term => output.toLowerCase().includes(term.toLowerCase()));
    const syntax = output.match(/syntax error at or near[^\n]{0,100}/i)?.[0].replace(/[^a-zA-Z0-9 _:$"\\.,;-]/g, '') ?? '';
    throw Error(`Staging access qualification failed (${code}; ${categories.join(', ')}; ${syntax}); raw provider details suppressed. Inspect state before retrying.`);
  } finally { unlinkSync(file); rmdirSync(directory); }
}
const read = `begin read only;set local statement_timeout='8s';select (${fingerprint}) as fingerprint,(${policies}) as policies,(${grants}) as grants,
 to_regprocedure('${sig}') is not null as installed,
 (select enabled from portal_identity_private.employee_rpc_settings) as employee_bridge,
 (select rolcanlogin and not rolsuper and not rolbypassrls and not rolinherit and rolconnlimit=2 from pg_roles where rolname='doji_employee_portal_login') as restricted_login;
 rollback;`;
const current = query(read)[0]!;
assert.equal(current.employee_bridge, true); assert.equal(current.restricted_login, true);
const receipt = join(workspace, 'access-preflight.json');
if (mode === 'preflight') {
  assert.equal(current.installed, false, 'Already installed; do not replay');
  writeFileSync(receipt, JSON.stringify({ ...current, sourceHash, rollbackHash, ref }, null, 2), { flag: 'wx' });
  writeFileSync(join(workspace, 'access-retaining-rollback.sql'), rollback, { flag: 'wx' });
  console.log('PASS: Staging-only prerequisites and existing function/permission fingerprints captured. No changes.');
} else {
  const before = JSON.parse(readFileSync(receipt, 'utf8'));
  assert.equal(before.ref, ref); assert.equal(before.sourceHash, sourceHash); assert.equal(before.rollbackHash, rollbackHash);
  for (const key of ['fingerprint', 'policies', 'grants']) assert.equal(current[key], before[key], `Existing ${key} drifted`);
  const guard = `do $$begin if (${fingerprint})<>'${before.fingerprint}' or (${policies})<>'${before.policies}' or (${grants})<>'${before.grants}' then raise exception 'Existing contract drift';end if;end$$;`;
  if (mode === 'validate' || mode === 'install') {
    assert.equal(current.installed, false);
    if (mode === 'install') {
      const validated = JSON.parse(readFileSync(join(workspace, 'access-validated.json'), 'utf8'));
      assert.equal(validated.sourceHash, sourceHash); assert.equal(validated.rollbackHash, rollbackHash);
      assert.equal(validated.fingerprint, before.fingerprint);
    }
    assert.equal(source.match(/^begin;$/gm)?.length, 1); assert.equal(source.match(/^commit;$/gm)?.length, 1);
    const body = source.replace(/^begin;$/m, () => `begin;\n${guard}`).replace(/^commit;$/m, '');
    const checks = `do $$begin
      if not has_function_privilege('doji_employee_application','${sig}','execute') or
        exists(select 1 from unnest(array['anon','authenticated','service_role','doji_employee','doji_business','doji_identity_resolver','doji_staging_development']) r
         where has_function_privilege(r,'${sig}','execute')) then raise exception 'Access grants invalid';end if;
      if exists(select 1 from portal_identity_private.employee_access_settings where enabled) then raise exception 'Install must remain disabled';end if;
      end$$;${guard}`;
    const rollbackTest = mode === 'validate' ? `update portal_identity_private.employee_access_settings set enabled=true;
      ${rollback.replace(/^begin;$/m, '').replace(/^commit;$/m, '')}
      do $$begin if exists(select 1 from portal_identity_private.employee_access_settings where enabled) then raise exception 'Rollback failed';end if;end$$;` : '';
    query(`${body}\n${checks}\n${rollbackTest}\n${mode === 'validate' ? 'rollback' : 'commit'};select true as complete;`);
    writeFileSync(join(workspace, `access-${mode === 'validate' ? 'validated' : 'installed'}.json`), JSON.stringify({ ref, sourceHash, rollbackHash, fingerprint: before.fingerprint, at: new Date().toISOString() }, null, 2), { flag: 'wx' });
    console.log(mode === 'validate' ? 'PASS: exact Staging installation and disabling rollback rehearsed, all changes rolled back.' : 'PASS: installed disabled, existing member and employee contracts unchanged.');
  } else if (mode === 'seed' || mode === 'exercise') {
    assert.equal(current.installed, true);
    const filename = mode === 'seed' ? 'employee_access_staging_fixture' : 'employee_access_staging_checks';
    const fixture = readFileSync(new URL(`../supabase/overlays/${filename}.sql`, import.meta.url), 'utf8');
    assert.ok(fixture.includes("audience='client_01M51GRQJVKXFZ98RG21MK7J64'"));
    const result = query(fixture + '\nselect true as verified;');
    assert.equal(result[0]?.verified, true);
    writeFileSync(join(workspace, `access-${mode}.json`), JSON.stringify({ ref, sourceHash, fixtureHash: digest(fixture), at: new Date().toISOString(), passed: true }, null, 2), { flag: 'wx' });
    console.log(mode === 'seed' ? 'PASS: two synthetic employee-only test principals prepared; no provider users or messages.' : 'PASS: deployed replacement, exact retry, stale edit, group removal, scoped hints, disable and claims restoration; all exercise writes rolled back.');
  } else {
    assert.equal(current.installed, true);
    assert.equal(JSON.parse(readFileSync(join(workspace, 'access-installed.json'), 'utf8')).sourceHash, sourceHash);
    if (mode === 'enable') query(`begin;set local lock_timeout='2s';set local statement_timeout='8s';${guard}
      update portal_identity_private.employee_access_settings set enabled=true where singleton;commit;select true as complete;`);
    const result = query(`begin read only;select enabled from portal_identity_private.employee_access_settings where singleton;rollback;`)[0]!;
    writeFileSync(join(workspace, 'access-verification.json'), JSON.stringify({ ref, sourceHash, ...result, existingContractsUnchanged: true }, null, 2));
    console.log(JSON.stringify({ ...result, existingContractsUnchanged: true }));
  }
}
