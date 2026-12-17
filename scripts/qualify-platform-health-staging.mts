// Explicit Staging-only monitoring qualification; never accepts a project override.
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
  const directory = mkdtempSync(join(tmpdir(), 'doji-monitor-query-'));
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
        cwd: resolve(import.meta.dirname, '..'),
        encoding: 'utf8',
        timeout: 45000,
        maxBuffer: 2e6,
        stdio: ['ignore', 'pipe', 'pipe'],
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
      'Staging monitoring query failed; provider details suppressed. Inspect state before retrying.',
    );
  } finally {
    unlinkSync(file);
    rmdirSync(directory);
  }
}
const source = (name: string) =>
  readFileSync(new URL(`../supabase/overlays/${name}.sql`, import.meta.url), 'utf8').replaceAll(
    '\r\n',
    '\n',
  );
const readiness = source('doji_readiness_v1'),
  progress = source('platform_progress_v1');
const rollback = source('platform_progress_v1.rollback');
const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const hashes = {
  readiness: digest(readiness),
  progress: digest(progress),
  rollback: digest(rollback),
};
const validation = join(
  evidence,
  `validated-${digest(readFileSync(new URL(import.meta.url), 'utf8')).slice(0, 12)}.json`,
);
const fingerprint = `select md5(string_agg(pg_get_functiondef(oid)||coalesce(proacl::text,''),'|' order by oid))
 from pg_proc where prokind='f' and pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'portal_identity_private'::regnamespace)
 and proname<>'inspect_doji_readiness_v1'`;
const policyFingerprint = `select md5(coalesce(string_agg(row_to_json(p)::text,'' order by p.oid),'')) from pg_policy p`;
const result = query(`begin read only;set local statement_timeout='8s';
 select to_regprocedure('public.inspect_doji_readiness_v1(uuid)') is not null as readiness_installed,
 to_regclass('platform_progress_private.settings') is not null as progress_installed,
 (select enabled and project_ref='${ref}' from employee_health_snapshot_private.settings) as cache_enabled,
 (select observed_at from employee_health_snapshot_private.snapshot) as observed_at,
 (select count(*) from (select id from public.media_objects_pending_delete limit 101) q) as queued_media_bounded,
 (select count(*) from (select user_id from public.account_deletion_cleanup limit 101) q) as queued_accounts_bounded,
 (${fingerprint}) as fingerprint, (${policyFingerprint}) as policies;
 rollback;`);
const current = result[0]!;
assert.equal(
  current.cache_enabled,
  true,
  'Existing collector must already be Staging-bound and enabled',
);
const receipt = join(evidence, 'preflight.json');
if (mode === 'preflight') {
  assert.equal(
    current.readiness_installed,
    false,
    'Do not overwrite an existing readiness installation',
  );
  assert.equal(current.progress_installed, false);
  writeFileSync(receipt, JSON.stringify({ ref, hashes, ...current }, null, 2), { flag: 'wx' });
  writeFileSync(
    join(evidence, 'retaining-rollback.sql'),
    rollback + '\n' + source('doji_readiness_v1.rollback'),
    { flag: 'wx' },
  );
  console.log(JSON.stringify({ ...current, fingerprint: undefined, policies: undefined }));
} else {
  const before = JSON.parse(readFileSync(receipt, 'utf8'));
  assert.equal(before.ref, ref);
  assert.deepEqual(before.hashes, hashes);
  assert.equal(
    current.fingerprint,
    before.fingerprint,
    'Member/employee function or permission drift',
  );
  assert.equal(current.policies, before.policies, 'Policy drift');
  const guard = `do $$begin if (${fingerprint})<>'${before.fingerprint}' or (${policyFingerprint})<>'${before.policies}'
   or not exists(select 1 from employee_health_snapshot_private.settings where enabled and project_ref='${ref}')
   then raise exception 'Staging monitoring preflight drift';end if;end$$;`;
  const body = (sql: string) => sql.replace(/^begin;$/m, '').replace(/^commit;$/m, '');
  if (mode === 'validate' || mode === 'install') {
    assert.equal(current.progress_installed, false);
    assert.equal(current.readiness_installed, false);
    if (mode === 'install')
      assert.deepEqual(JSON.parse(readFileSync(validation, 'utf8')).hashes, hashes);
    const rehearsal =
      mode === 'validate'
        ? `
      update platform_progress_private.settings set enabled=true;
      update doji_readiness_private.settings set enabled=true;
      do $$declare c jsonb;r jsonb;begin
       c:=platform_progress_private.cleanup_v1();r:=platform_progress_private.readiness_v1();
       if c->>'status'<>'ready' or r->>'status'<>'ready' then raise exception 'Monitoring probes unavailable';end if;
       if exists(select 1 from pg_roles where rolname in('anon','authenticated','service_role','doji_employee','doji_employee_application','doji_business')
        and has_function_privilege(rolname,'platform_progress_private.cleanup_v1()','execute')) then raise exception 'Unexpected direct access';end if;
      end$$;
      savepoint readers_ready;
      create or replace function platform_progress_private.cleanup_v1() returns jsonb
       language plpgsql stable security definer set search_path='' as $$begin raise exception 'Synthetic failure';end$$;
      select public.capture_employee_health_snapshot_v1('${ref}',
       (select delivery||jsonb_build_object('checked_at',clock_timestamp()) from employee_health_snapshot_private.snapshot));
      do $$begin if (select workflows#>>'{progress,cleanup,status}' from employee_health_snapshot_private.snapshot)<>'unavailable'
       then raise exception 'Failure not isolated';end if;end$$;
      rollback to readers_ready;
      select public.capture_employee_health_snapshot_v1('${ref}',
       (select delivery||jsonb_build_object('checked_at',clock_timestamp()) from employee_health_snapshot_private.snapshot));
      do $$begin if (select workflows#>>'{progress,cleanup,status}' from employee_health_snapshot_private.snapshot)<>'ready'
       then raise exception 'Recovery failed';end if;end$$;
      alter table employee_health_snapshot_private.snapshot disable trigger platform_progress_enrich;
      update employee_health_snapshot_private.snapshot set observed_at=clock_timestamp()-interval '4 minutes';
      do $$begin if employee_health_snapshot_private.read_v1(false)->>'stale'<>'true' then raise exception 'Stale read not identified';end if;end$$;
      ${body(rollback)}
      do $$begin if exists(select 1 from pg_trigger where tgname='platform_progress_enrich') then raise exception 'Rollback hook remains';end if;end$$;`
        : '';
    query(`begin;set local search_path=public,extensions;${guard}${body(readiness)}${body(progress)}${rehearsal}${guard}
      ${mode === 'validate' ? 'rollback' : 'commit'}; select true as complete;`);
    writeFileSync(
      mode === 'validate' ? validation : join(evidence, 'installed.json'),
      JSON.stringify(
        { ref, hashes, at: new Date().toISOString(), existingContractsUnchanged: true },
        null,
        2,
      ),
      { flag: 'wx' },
    );
    console.log(
      mode === 'validate'
        ? 'PASS: exact Staging probes, permissions and rollback rehearsed; all changes rolled back.'
        : 'PASS: installed disabled; member/employee functions and policies unchanged.',
    );
  } else {
    assert.equal(current.progress_installed, true);
    assert.equal(current.readiness_installed, true);
    assert.deepEqual(
      JSON.parse(readFileSync(join(evidence, 'installed.json'), 'utf8')).hashes,
      hashes,
    );
    if (mode === 'enable')
      query(`begin;set local lock_timeout='2s';set local statement_timeout='8s';${guard}
      update doji_readiness_private.settings set enabled=true;
      update platform_progress_private.settings set enabled=true;commit;select true as complete;`);
    const observed = query(`begin read only;set local statement_timeout='3s';
      select observed_at,workflows->'progress' as progress from employee_health_snapshot_private.snapshot;rollback;`);
    writeFileSync(
      join(evidence, 'verification.json'),
      JSON.stringify({ ref, hashes, observed, at: new Date().toISOString() }, null, 2),
    );
    console.log(JSON.stringify(observed));
  }
}
