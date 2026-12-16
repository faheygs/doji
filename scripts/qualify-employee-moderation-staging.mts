// Explicitly Staging-only release steps. Never imports historical release runners.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, isAbsolute } from 'node:path';
import { employeeModerationContracts } from '../infra/portal-identity/employee-moderation-contracts.mts';
import { guardModerationInstall } from './employee-moderation-install.mts';

assert.equal(process.argv.length, 4, 'Expected mode and the captured Staging workspace');
const mode = process.argv[2], workspace = resolve(process.argv[3]!);
assert.ok(['preflight', 'validate', 'install', 'enable', 'verify'].includes(mode ?? ''));
assert.ok(isAbsolute(process.argv[3]!));
const ref = 'ohrcupagdoilkwhecict';
assert.equal((await readFile(join(workspace, 'supabase/.temp/project-ref'), 'utf8')).trim(), ref);
assert.equal(JSON.parse(await readFile(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref, ref);
const source = await readFile(new URL('../supabase/overlays/employee_moderation_bridge_v1.sql', import.meta.url), 'utf8');
const sourceHash = createHash('sha256').update(source).digest('hex');
const fingerprint = `select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
  from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace)
  and p.proname<>'employee_moderation_rpc_v1'`;
function query(sql: string): Record<string, unknown>[] {
  let output: string;
  // File input avoids interpreting SQL's leading -- comment as a CLI option.
  const directory = mkdtempSync(join(tmpdir(), 'doji-staging-moderation-query-'));
  const file = join(directory, 'query.sql');
  try {
    writeFileSync(file, sql, { flag: 'wx' });
    output = execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', 'db', 'query', '--file', file,
      '--linked', '--workdir', workspace, '--output-format', 'json'], {
      cwd: resolve(import.meta.dirname, '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 45000, maxBuffer: 2e6,
    });
  } catch (error) {
    const output = error && typeof error === 'object' && 'stderr' in error ? String(error.stderr) + ('stdout' in error ? String(error.stdout) : '') : '';
    const code = output.match(/"code"\s*:\s*"([A-Za-z0-9_-]{1,80})"/)?.[1] ?? 'Unavailable';
    const categories = ['permission', 'syntax', 'transaction', 'read-only', 'confirmation', '--yes', 'DDL', 'write', 'timeout', 'drift', 'schema', 'role', 'statement', 'multiple', 'unsupported']
      .filter(term => output.toLowerCase().includes(term.toLowerCase()));
    const syntax = output.match(/syntax error at or near[^\n]{0,100}/i)?.[0].replace(/[^a-zA-Z0-9 _:$"\\.,;-]/g, '') ?? '';
    throw Error(`Staging operation failed (${code}; ${categories.join(', ')}; ${syntax}); raw details suppressed. Inspect state before retrying.`);
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
  const response: unknown = JSON.parse(output.slice(output.indexOf('{')));
  assert.ok(response && typeof response === 'object' && 'rows' in response && Array.isArray(response.rows));
  return response.rows as Record<string, unknown>[];
}
const signatures = Object.entries(employeeModerationContracts).map(([name, spec]) =>
  `('${name}', 'public.${name}(${spec.types.join(',')})', ARRAY[${spec.fields.map(field => `'${field}'`).join(',')}])`).join(',');
const preflightSql = `begin read only;set local statement_timeout='8s';
  select (${fingerprint}) as fingerprint,
    to_regprocedure('portal_identity_private.employee_moderation_rpc_v1(text,text,text,text,boolean,text,jsonb)') is not null as installed,
    (select bool_and(to_regprocedure(sig) is not null and (select proargnames from pg_proc where oid=to_regprocedure(sig))=fields)
      from (values ${signatures}) as contracts(name,sig,fields)) as exact_contracts,
    (select enabled from moderation_queue_private.settings) as queues,
    (select enabled from moderation_assignment_private.settings) as assignments,
    (select enabled from report_conversation_private.settings) as conversation,
    (select enabled from report_ownership_private.settings) as ownership,
    (select enabled and context_enabled from report_history_private.settings) as history,
    (select enabled from portal_identity_private.employee_rpc_settings) as employee_bridge,
    (select rolcanlogin and not rolsuper and not rolbypassrls and not rolinherit and rolconnlimit=2 from pg_roles where rolname='doji_employee_portal_login') as restricted_login;
  rollback;`;
const current = query(preflightSql)[0]!;
for (const key of ['exact_contracts','queues','assignments','conversation','ownership','history','employee_bridge','restricted_login'])
  assert.equal(current[key], true, 'Staging prerequisite: ' + key);
const receipt = join(workspace, 'moderation-preflight.json');
if (mode === 'preflight') {
  assert.equal(current.installed, false, 'Already installed; do not replay');
  await writeFile(receipt, JSON.stringify({ ...current, sourceHash, ref }, null, 2) + '\n', { flag: 'wx' });
  console.log('PASS: exact Staging contracts, gates, restricted login and fresh baseline captured. No changes.');
} else {
  const prior = JSON.parse(await readFile(receipt, 'utf8'));
  assert.equal(prior.ref, ref);
  assert.equal(prior.sourceHash, sourceHash, 'Reviewed SQL changed');
  assert.equal(current.fingerprint, prior.fingerprint, 'Existing contracts drifted');
  const guard = `do $$begin if (${fingerprint})<>'${prior.fingerprint}' then raise exception 'Staging contract drift';end if;end$$;`;
  if (mode === 'install' || mode === 'validate') {
    assert.equal(current.installed, false);
    const guarded = guardModerationInstall(source, guard, mode === 'validate');
    query(guarded + '\nselect false as enabled;');
    if (mode === 'validate') { console.log('Exact installation rolled back successfully.'); process.exit(0); }
    console.log('Installed employee-only bridge with access disabled; existing contracts unchanged.');
  } else {
    assert.equal(current.installed, true);
    if (mode === 'enable') query(`begin;set local lock_timeout='2s';set local statement_timeout='8s';${guard}
      update portal_identity_private.employee_moderation_settings set enabled=true where singleton;commit;select true as enabled;`);
    const verification = query(`begin read only;set local statement_timeout='8s';select (${fingerprint}) as fingerprint,
      (select enabled from portal_identity_private.employee_moderation_settings where singleton) as enabled,
      has_function_privilege('doji_employee_application','portal_identity_private.employee_moderation_rpc_v1(text,text,text,text,boolean,text,jsonb)','execute') as employee_access,
      (select bool_and(not has_function_privilege(role_name,'portal_identity_private.employee_moderation_rpc_v1(text,text,text,text,boolean,text,jsonb)','execute'))
        from unnest(array['anon','authenticated','doji_employee','doji_business','service_role','doji_identity_resolver','doji_staging_development']) as role_name) as other_roles_denied;
      rollback;`)[0]!;
    assert.equal(verification.fingerprint, prior.fingerprint);
    assert.equal(verification.employee_access, true);
    assert.equal(verification.other_roles_denied, true);
    await writeFile(join(workspace, 'moderation-verification.json'), JSON.stringify({ ref, ...verification }, null, 2) + '\n');
    console.log(JSON.stringify({ enabled: verification.enabled, existingContractsUnchanged: true, employeeOnly: true }));
  }
}
