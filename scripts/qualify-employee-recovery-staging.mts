// Explicit Staging-only qualification. No member contract or runtime deployment.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, isAbsolute } from 'node:path';
import { employeeRouteContracts } from '../infra/portal-identity/employee-route-contracts.mts';
import { guardModerationInstall } from './employee-moderation-install.mts';

assert.equal(process.argv.length, 4, 'Expected mode and captured Staging workspace');
const mode = process.argv[2],
  workspace = resolve(process.argv[3]!);
assert.ok(['preflight', 'validate', 'install', 'enable', 'verify'].includes(mode ?? ''));
assert.ok(isAbsolute(process.argv[3]!));
const ref = 'ohrcupagdoilkwhecict';
assert.equal(readFileSync(join(workspace, 'supabase/.temp/project-ref'), 'utf8').trim(), ref);
assert.equal(
  JSON.parse(readFileSync(join(workspace, 'supabase/.temp/linked-project.json'), 'utf8')).ref,
  ref,
);
const source = readFileSync(
  new URL('../supabase/overlays/employee_moderation_recovery_v1.sql', import.meta.url),
  'utf8',
);
const rollback = readFileSync(
  new URL('../supabase/overlays/employee_moderation_recovery_v1.rollback.sql', import.meta.url),
  'utf8',
);
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const sourceHash = digest(source),
  rollbackHash = digest(rollback);
const sig =
  'portal_identity_private.employee_moderation_recovery_v1(text,text,text,text,boolean,text,text,uuid,uuid,text,jsonb)';
const fingerprint = `select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace)
 and p.proname<>'employee_moderation_recovery_v1'`;
const names = [
  'admin_decide_report_v3',
  'admin_review_moderation_appeal',
  'admin_safety_removal_command_v1',
  'admin_editorial_command_v1',
];
const contracts = names
  .map((name) => {
    const c = employeeRouteContracts[name]!;
    return `('public.${name}(${c.types.join(',')})',array[${c.fields.map((f) => `'${f}'`).join(',')}])`;
  })
  .join(',');
function query(body: string): Record<string, unknown>[] {
  const directory = mkdtempSync(join(tmpdir(), 'doji-recovery-query-')),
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
    const response: unknown = JSON.parse(raw.slice(raw.indexOf('{')));
    assert.ok(
      response &&
        typeof response === 'object' &&
        'rows' in response &&
        Array.isArray(response.rows),
    );
    return response.rows as Record<string, unknown>[];
  } catch {
    throw Error(
      'Staging recovery operation failed. Inspect current state before retrying; provider details suppressed.',
    );
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
}
const current = query(`begin read only;set local statement_timeout='8s';select
 (${fingerprint}) as fingerprint, pg_database_size(current_database()) as database_bytes,
 (select count(*) from pg_stat_activity) as connections,current_setting('max_connections')::integer as max_connections,
 to_regprocedure('${sig}') is not null as installed,
 (select rolconnlimit=2 and rolcanlogin and not rolsuper and not rolbypassrls and not rolinherit from pg_roles where rolname='doji_employee_portal_login') as restricted_login,
 (select enabled from portal_identity_private.employee_rpc_settings where singleton) as employee_bridge,
 (select enabled from portal_identity_private.employee_moderation_settings where singleton) as moderation_bridge,
 (select enabled from report_ownership_private.settings where singleton) as ownership,
 (select bool_and(to_regprocedure(signature) is not null and (select proargnames from pg_proc where oid=to_regprocedure(signature))=fields)
  from (values ${contracts}) c(signature,fields)) as exact_contracts;rollback;`)[0]!;
for (const key of [
  'restricted_login',
  'employee_bridge',
  'moderation_bridge',
  'ownership',
  'exact_contracts',
])
  assert.equal(current[key], true, 'Staging prerequisite: ' + key);
// Conservative headroom within the documented free 500 MB database ceiling.
assert.ok(Number(current.database_bytes) < 400_000_000, 'Database headroom requires review');
assert.ok(
  Number(current.connections) < Number(current.max_connections) - 10,
  'Connection headroom requires review',
);
const capture = join(workspace, 'recovery-preflight.json');
if (mode === 'preflight') {
  assert.equal(current.installed, false, 'Already installed; inspect rather than replay');
  writeFileSync(
    capture,
    JSON.stringify({ ref, sourceHash, rollbackHash, ...current }, null, 2) + '\n',
    { flag: 'wx' },
  );
  console.log(
    'PASS: Staging contracts, gates, capacity, restricted login and baseline captured; no changes.',
  );
  process.exit(0);
}
const before = JSON.parse(readFileSync(capture, 'utf8'));
assert.equal(before.ref, ref);
assert.equal(before.sourceHash, sourceHash, 'Recovery SQL drift');
assert.equal(before.rollbackHash, rollbackHash, 'Recovery rollback drift');
assert.equal(current.fingerprint, before.fingerprint, 'Existing contract drift');
assert.match(before.fingerprint, /^[a-f0-9]{32}$/);
const guard = `do $$begin if (${fingerprint})<>'${before.fingerprint}' then raise exception 'Existing contract drift';end if;end$$;`;
const permissions = `do $$begin
 if not has_function_privilege('doji_employee_application','${sig}','execute')
 or exists(select 1 from unnest(array['anon','authenticated','service_role','doji_employee','doji_business','doji_identity_resolver','doji_staging_development']) r
  where has_function_privilege(r,'${sig}','execute'))
 or exists(select 1 from unnest(array['anon','authenticated','service_role','doji_employee','doji_business','doji_employee_application','doji_staging_development']) r
  cross join unnest(array['moderation_recovery_intents','moderation_recovery_settings']) t
  where has_table_privilege(r,'portal_identity_private.'||t,'select,insert,update,delete'))
 or (select count(*) from pg_class where oid in ('portal_identity_private.moderation_recovery_intents'::regclass,'portal_identity_private.moderation_recovery_settings'::regclass) and relrowsecurity)<>2
 then raise exception 'Recovery permission qualification failed';end if;end$$;`;
if (mode === 'validate' || mode === 'install') {
  assert.equal(current.installed, false);
  if (mode === 'install') {
    const validated = JSON.parse(readFileSync(join(workspace, 'recovery-validated.json'), 'utf8'));
    assert.deepEqual(validated, { ref, sourceHash, rollbackHash, fingerprint: before.fingerprint });
  }
  let candidate = source.replace(
    'commit;',
    () => `${permissions}
 do $$begin if (select enabled from portal_identity_private.moderation_recovery_settings where singleton) then raise exception 'Expected disabled recovery';end if;end$$;
 commit;`,
  );
  if (mode === 'validate') {
    // Rehearse retaining rollback in this same transaction, with no business command.
    const inverse = rollback.slice(rollback.indexOf('update '), rollback.indexOf('commit;'));
    candidate = candidate.replace(
      'commit;',
      () => `update portal_identity_private.moderation_recovery_settings set enabled=true where singleton;
 ${inverse}
 do $$begin if (select enabled from portal_identity_private.moderation_recovery_settings where singleton) then raise exception 'Rollback failed';end if;end$$;
 commit;`,
    );
  }
  query(
    guardModerationInstall(candidate, guard, mode === 'validate') + '\nselect true as qualified;',
  );
  const exists = query(
    `begin read only;select to_regprocedure('${sig}') is not null as installed,(${fingerprint}) as fingerprint;rollback;`,
  )[0]!;
  assert.equal(exists.installed, mode === 'install');
  assert.equal(exists.fingerprint, before.fingerprint);
  if (mode === 'validate')
    writeFileSync(
      join(workspace, 'recovery-validated.json'),
      JSON.stringify({ ref, sourceHash, rollbackHash, fingerprint: before.fingerprint }),
      { flag: 'wx' },
    );
  console.log(
    mode === 'validate'
      ? 'PASS: exact installation, permissions and retaining rollback rehearsed; all changes rolled back.'
      : 'PASS: employee-only recovery installed disabled; existing contracts unchanged.',
  );
} else {
  assert.equal(current.installed, true);
  if (mode === 'enable')
    query(`begin;set local lock_timeout='2s';set local statement_timeout='8s';${guard}${permissions}
 update portal_identity_private.moderation_recovery_settings set enabled=true where singleton;commit;select true as enabled;`);
  const verified = query(`begin read only;set local statement_timeout='8s';${guard}${permissions}
 select enabled,(${fingerprint}) as fingerprint from portal_identity_private.moderation_recovery_settings where singleton;rollback;`)[0]!;
  writeFileSync(
    join(workspace, 'recovery-verification.json'),
    JSON.stringify({ ref, sourceHash, ...verified }, null, 2),
  );
  console.log(
    JSON.stringify({
      enabled: verified.enabled,
      employeeOnly: true,
      existingContractsUnchanged: true,
    }),
  );
}
