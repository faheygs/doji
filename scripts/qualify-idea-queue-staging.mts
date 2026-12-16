// Separately authorized Staging-only employee read correction; no member writes.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, isAbsolute } from 'node:path';
import { employeeIdeaQueueState, ideaQueueDispatcher } from './employee-idea-queue-state.mts';

assert.equal(process.argv.length, 4, 'Expected mode and captured Staging workspace');
const mode = process.argv[2],
  workspace = resolve(process.argv[3]!);
assert.ok(['preflight', 'validate', 'install', 'verify', 'rollback'].includes(mode ?? ''));
assert.ok(isAbsolute(process.argv[3]!));
const ref = 'ohrcupagdoilkwhecict';
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(
  JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref,
  ref,
);
function query(sql: string): Record<string, unknown> {
  const directory = mkdtempSync(join(tmpdir(), 'doji-idea-queue-query-'));
  const file = join(directory, 'query.sql');
  try {
    writeFileSync(file, sql, { flag: 'wx' });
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
        timeout: 45000,
        maxBuffer: 2e6,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    const parsed = JSON.parse(output.slice(output.indexOf('{')));
    assert.ok(Array.isArray(parsed.rows) && parsed.rows.length === 1);
    return parsed.rows[0];
  } catch {
    throw Error(
      'Staging queue operation failed; raw provider output suppressed. Inspect state before retrying a write.',
    );
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
}
const inspect = `begin read only;set local statement_timeout='8s';
select pg_get_functiondef('${ideaQueueDispatcher}'::regprocedure) as definition,
 (select proacl::text from pg_proc where oid='${ideaQueueDispatcher}'::regprocedure) as acl,
 (select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in
 ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace,'staff_workflow_private'::regnamespace)
 and p.oid<>'${ideaQueueDispatcher}'::regprocedure) as other_contracts,
 (select enabled from portal_identity_private.employee_rpc_settings where singleton) as employee_enabled,
 (select enabled from staff_workflow_private.settings where singleton) as ownership_enabled,
 (select bool_and(not has_function_privilege(r,'${ideaQueueDispatcher}','execute'))
 from unnest(array['anon','authenticated','service_role','doji_employee','doji_business']) r) as member_roles_denied;
rollback;`;
const current = query(inspect);
assert.equal(current.employee_enabled, true);
assert.equal(current.ownership_enabled, true);
assert.equal(current.member_roles_denied, true);
assert.equal(typeof current.definition, 'string');
const receipt = join(workspace, 'idea-queue-preflight.json');
if (mode === 'preflight') {
  const candidate = employeeIdeaQueueState(String(current.definition));
  writeFileSync(
    receipt,
    JSON.stringify({ ref, ...current, installedHash: candidate.installedHash }, null, 2) + '\n',
    { flag: 'wx' },
  );
  writeFileSync(join(workspace, 'idea-queue-rollback.sql'), candidate.rollback, { flag: 'wx' });
  console.log(
    'PASS: Staging-only predecessor, grants and unchanged-contract baseline captured; no changes.',
  );
} else {
  const prior = JSON.parse(readFileSync(receipt, 'utf8'));
  assert.equal(prior.ref, ref);
  const candidate = employeeIdeaQueueState(prior.definition);
  assert.equal(candidate.installedHash, prior.installedHash, 'Reviewed projection changed');
  assert.equal(current.acl, prior.acl, 'Employee grants drifted');
  assert.equal(current.other_contracts, prior.other_contracts, 'Unrelated contracts drifted');
  if (mode === 'validate' || mode === 'install') {
    assert.equal(
      String(current.definition).trimEnd(),
      String(prior.definition).trimEnd(),
      'Already installed or predecessor drifted',
    );
    query(
      (mode === 'validate' ? candidate.validate : candidate.install) + '\nselect true as applied;',
    );
  } else if (mode === 'rollback') {
    assert.equal(String(current.definition).trimEnd(), candidate.updated);
    query(candidate.rollback + '\nselect true as restored;');
  }
  const after = query(inspect);
  assert.equal(after.acl, prior.acl);
  assert.equal(after.other_contracts, prior.other_contracts);
  assert.equal(after.member_roles_denied, true);
  assert.equal(
    String(after.definition).trimEnd(),
    mode === 'validate' || mode === 'rollback'
      ? String(prior.definition).trimEnd()
      : candidate.updated,
  );
  writeFileSync(
    join(workspace, `idea-queue-${mode}.json`),
    JSON.stringify(
      {
        ref,
        mode,
        installedHash: candidate.installedHash,
        otherContractsUnchanged: true,
        grantsUnchanged: true,
        memberRolesDenied: true,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `PASS: ${mode}; exact employee read verified, other contracts and grants unchanged, member roles denied.`,
  );
}
