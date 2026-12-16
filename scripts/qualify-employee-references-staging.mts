// Explicit Staging-only employee read correction. Never changes member contracts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, isAbsolute } from 'node:path';
import { employeeRecordReferences } from './employee-record-references.mts';

assert.equal(process.argv.length, 4);
const mode = process.argv[2];
assert.ok(['preflight', 'validate', 'install', 'verify'].includes(mode ?? ''));
assert.ok(isAbsolute(process.argv[3]!));
const workspace = resolve(process.argv[3]!);
const ref = 'ohrcupagdoilkwhecict';
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(
  JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref,
  ref,
);
const signature = 'portal_identity_private.employee_rpc_v1(text,text,text,text,boolean,text,jsonb)';
const fingerprint = `select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
  from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace)
  and p.oid<>'${signature}'::regprocedure`;
function query(body: string): Record<string, unknown>[] {
  const directory = mkdtempSync(join(tmpdir(), 'doji-reference-query-'));
  const file = join(directory, 'query.sql');
  try {
    writeFileSync(file, body, { flag: 'wx' });
    const output = execFileSync(
      process.execPath,
      [
        'node_modules/supabase/dist/supabase.js',
        'db',
        'query',
        '--file',
        file,
        '--linked',
        '--workdir',
        workspace,
        '--output-format',
        'json',
      ],
      {
        cwd: resolve(import.meta.dirname, '..'),
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 45000,
        maxBuffer: 2e6,
      },
    );
    const response: unknown = JSON.parse(output.slice(output.indexOf('{')));
    assert.ok(
      response &&
        typeof response === 'object' &&
        'rows' in response &&
        Array.isArray(response.rows),
    );
    return response.rows as Record<string, unknown>[];
  } catch {
    throw Error(
      'Staging reference operation failed; inspect current state before retrying. Provider payload suppressed.',
    );
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
}
const state = () =>
  query(`begin read only;set local statement_timeout='8s';select
  pg_get_functiondef('${signature}'::regprocedure) as definition,
  (select proacl::text from pg_proc where oid='${signature}'::regprocedure) as acl,
  (${fingerprint}) as fingerprint,
  (select enabled from portal_reference_private.settings where singleton) as references_enabled,
  (select md5(string_agg(kind||record_id::text||reference,',' order by kind,record_id)) from portal_reference_private.records) as records,
  has_function_privilege('doji_employee_application','${signature}','execute') as employee_access,
  (select bool_and(not has_function_privilege(role_name,'${signature}','execute'))
    from unnest(array['anon','authenticated','doji_employee','doji_business','service_role','doji_identity_resolver','doji_staging_development']) as role_name) as denied;
  rollback;`)[0]!;
const current = state();
for (const key of ['references_enabled', 'employee_access', 'denied'])
  assert.equal(current[key], true, key);
assert.equal(typeof current.definition, 'string');
const capture = join(workspace, 'reference-preflight.json');
if (mode === 'preflight') {
  const candidate = employeeRecordReferences(current.definition as string);
  writeFileSync(capture, JSON.stringify({ ...current, ref }, null, 2), { flag: 'wx' });
  writeFileSync(join(workspace, 'employee-references.install.sql'), candidate.install, {
    flag: 'wx',
  });
  writeFileSync(join(workspace, 'employee-references.rollback.sql'), candidate.rollback, {
    flag: 'wx',
  });
  console.log(
    'PASS: Staging-only definition, member-contract baseline, stored references and permissions captured. No changes.',
  );
} else {
  const prior = JSON.parse(readFileSync(capture, 'utf8'));
  assert.equal(prior.ref, ref);
  const candidate = employeeRecordReferences(prior.definition);
  for (const key of ['fingerprint', 'acl', 'records'])
    assert.equal(current[key], prior[key], `No drift: ${key}`);
  if (mode !== 'verify') {
    assert.equal((current.definition as string).trimEnd(), prior.definition.trimEnd());
    const sql =
      mode === 'validate' ? candidate.install.replace(/commit;$/, 'rollback;') : candidate.install;
    query(sql + '\nselect true as completed;');
  }
  const after = state();
  for (const key of ['fingerprint', 'acl', 'records', 'employee_access', 'denied'])
    assert.equal(after[key], prior[key], `Preserved: ${key}`);
  assert.equal(
    (after.definition as string).trimEnd(),
    mode === 'validate' ? prior.definition.trimEnd() : candidate.updated,
  );
  writeFileSync(
    join(workspace, `reference-${mode}.json`),
    JSON.stringify(
      {
        ref,
        mode,
        memberContractsUnchanged: true,
        recordsUnchanged: true,
        permissionsUnchanged: true,
      },
      null,
      2,
    ),
  );
  console.log(
    `PASS: ${mode}; exact employee-only change, unchanged member contracts, stored records and permissions.`,
  );
}
