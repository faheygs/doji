// Disposable, network-disabled PostgreSQL only. Never accepts a hosted target.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createCleanRoom } from './database/clean-room.mts';
import { installDevelopmentBase, developmentRealmSql, developmentFixtureId as id } from './database/admin-development-fixture.mts';
import { quote, source } from './database/integration.mts';
import { errorOutput } from './database/contracts.mts';

assert.equal(process.argv.length, 2);
const room = createCleanRoom();
const sql = (query: string) => room.sql('set role postgres;set search_path=public,extensions;\n' + query);
const client = 'client_01M3T5GJM7JZVQQ7CGHNJD0QMZ';
function expression(name: string, args: unknown, subject = 'user_access_1', mfa = true) {
  return `portal_identity_private.employee_access_rpc_v1('https://api.workos.com/user_management/${client}',
    '${client}',${quote(subject)},'session_access',${mfa},${quote(name)},${quote(JSON.stringify(args))}::jsonb)`;
}
const call = (name: string, args: unknown = {}, subject?: string, mfa?: boolean) => JSON.parse(sql(
  `begin;set local role doji_employee_application;select ${expression(name, args, subject, mfa)};commit;`));
const version = (n: number) => sql(`select updated_at from public.admin_employees where id='${id(n)}'`);
const input = (n: number, roles: string[], more: Record<string, unknown> = {}) => ({
  action: 'replace', target: id(n), expectedVersion: version(n), roles,
  reason: '', requestId: randomUUID(), ...more,
});
const command = (value: unknown, subject?: string) => call('employee_access_command_v1', { p_input: value }, subject);
try {
  await room.start(); await installDevelopmentBase(room);
  sql(developmentRealmSql);
  sql(`update portal_identity_private.employee_rpc_settings set enabled=true;
    ${[1, 2, 3].map(n => `select portal_identity_private.bind_identity('employee','user_access_${n}','${id(n)}','Synthetic access test binding');
      select portal_identity_private.prepare_employee_actor_v1('${id(n)}','Synthetic access test attribution');
      select portal_identity_private.set_principal_state('${id(n)}',1,'active','Synthetic test activation');
      insert into public.admin_employees(id,display_name,status,roles) values('${id(n)}','Test access ${n}','active',array['${n === 1 ? 'super_admin' : 'moderator'}']);
      insert into portal_identity_private.employee_contacts(id,email,verified_at) values('${id(n)}','access${n}@test.invalid',now());`).join('\n')}`);
  const fingerprint = () => sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
    from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace)`);
  const before = fingerprint();
  sql(source('supabase/overlays/employee_access_v1.sql'));
  const originalRpc = sql("select pg_get_functiondef('portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)'::regprocedure)");
  sql(source('supabase/overlays/employee_access_directory_v2.sql'));
  const directoryRpc = sql("select pg_get_functiondef('portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)'::regprocedure)");
  const originalReplace = sql("select pg_get_functiondef('portal_identity_private.employee_access_replace_v1(uuid,jsonb)'::regprocedure)");
  sql(source('supabase/overlays/employee_access_direct_save_v1.sql'));
  assert.equal(fingerprint(), before);
  assert.throws(() => call('employee_access_snapshot_v1'));
  sql('update portal_identity_private.employee_access_settings set enabled=true');
  const signature = 'portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)';
  for (const role of ['anon','authenticated','service_role','doji_employee','doji_business','doji_identity_resolver'])
    assert.equal(sql(`select has_function_privilege('${role}','${signature}','execute')`), 'f');
  assert.throws(() => call('employee_access_snapshot_v1', {}, 'user_access_1', false));
  assert.throws(() => call('employee_access_snapshot_v1', {}, 'user_access_2'));
  assert.equal(call('employee_access_snapshot_v1').items.length, 3);
  const search = (p_search = '', p_after: string | null = null, p_ids: string[] | null = null) => call('employee_access_directory_v2', { p_search, p_after, p_ids });
  assert.equal(search().items.length, 3);
  assert.throws(() => call('employee_access_directory_v2', { p_search: '', p_after: null, p_ids: null }, 'user_access_2'));
  assert.throws(() => call('employee_access_directory_v2', { p_search: '', p_after: null, p_ids: null }, 'user_access_1', false));
  assert.throws(() => search('x'.repeat(161)));
  for (const reason of [null, ' ', 'x'.repeat(1001)]) assert.throws(() => command(input(2, [], { reason })));
  const replace = input(2, ['business_reviewer']);
  const receipt = command(replace);
  assert.deepEqual(receipt.after.roles, ['business_reviewer']);
  assert.deepEqual(receipt.before.roles, ['moderator']);
  assert.equal(command(replace).replayed, true);
  const accessHistory = call('employee_access_history_v1', { p_target: id(2), p_before_at: null, p_before_id: null });
  assert.equal(accessHistory.items[0].reason, '');
  assert.equal(accessHistory.items[0].actor_name, 'Test access 1');
  assert.ok(accessHistory.items[0].occurred_at);
  assert.equal(sql(`select reason is null from public.admin_audit_log where request_id='${replace.requestId}'`), 't');
  assert.throws(() => command({ ...replace, roles: ['moderator'] }));
  assert.throws(() => command({ ...replace, requestId: randomUUID() }));
  assert.throws(() => command(input(3, ['super_admin']), 'user_access_2'));
  assert.throws(() => command(input(3, ['made_up'])));
  assert.throws(() => command(input(3, ['moderator','moderator'])));
  assert.throws(() => command(input(1, [])), /./, 'Last administrator protected');
  assert.throws(() => command(input(1, [], { action: 'disable' })));
  assert.deepEqual(call('employee_access_channels_v1', {}, 'user_access_2'), [`staff:access:${id(2)}`]);
  assert.deepEqual(call('employee_access_channels_v1'), [`staff:access:${id(1)}`, 'staff:access:directory']);
  assert.equal(sql(`select count(*) from public.domain_event_outbox where topic='staff:access:${id(2)}' and event_type='employee.access.changed'`), '1');
  const group = { action: 'create-group', target: id(20), expectedRevision: null, name: 'Synthetic reviewers', members: [id(2)],
    reason: '', requestId: randomUUID() };
  assert.equal(command(group).after.revision, 1);
  assert.equal(command(group).replayed, true);
  const change = { ...group, action: 'replace-members', expectedRevision: 1, members: [id(3)], requestId: randomUUID() };
  assert.equal(command(change).after.revision, 2);
  assert.throws(() => command({ ...change, requestId: randomUUID() }));
  assert.throws(() => command({ ...group, target: id(21), requestId: randomUUID() }));
  assert.deepEqual(call('employee_access_snapshot_v1').groups[0].members, [id(3)]);
  assert.equal(sql(`select roles::text from public.admin_employees where id='${id(3)}'`), '{moderator}');
  const history = call('employee_access_history_v1', { p_target: id(20), p_before_at: null, p_before_id: null });
  assert.equal(history.items.length, 2); assert.equal(history.items[0].actor_name, 'Test access 1');
  assert.equal(history.items[0].reason, change.reason);
  assert.equal(command(input(3, [], { action: 'disable' })).after.status, 'disabled');
  assert.throws(() => call('employee_access_channels_v1', {}, 'user_access_3'));
  assert.throws(() => command(input(3, ['moderator'])));
  sql(`update public.admin_employees set status='pending' where id='${id(3)}'`);
  assert.equal(command(input(3, ['business_reviewer'])).after.status, 'pending', 'Prepared access never activates');
  assert.equal(search().items.length, 2, 'Only active employees appear in search');
  assert.equal(search('', null, [id(3)]).items[0].status, 'pending', 'Existing membership can still be identified');
  sql(`begin;${Array.from({ length: 103 }, (_, index) => index + 100).map(n => `
    select portal_identity_private.bind_identity('employee','user_access_${n}','${id(n)}','Synthetic directory pagination');
    select portal_identity_private.prepare_employee_actor_v1('${id(n)}','Synthetic directory pagination');
    insert into public.admin_employees(id,display_name,status,roles) values('${id(n)}','Search employee ${n}','active','{}');
    insert into portal_identity_private.employee_contacts(id,email,verified_at) values('${id(n)}','access${n}@test.invalid',now());`).join('\n')}commit;`);
  const first = search(), second = search('', first.items.at(-1).user_id), third = search('', second.items.at(-1).user_id);
  assert.deepEqual([first.items.length, second.items.length, third.items.length], [50, 50, 5]);
  assert.deepEqual([first.hasMore, second.hasMore, third.hasMore], [true, true, false]);
  assert.equal(new Set([...first.items, ...second.items, ...third.items].map((e: { user_id: string }) => e.user_id)).size, 105);
  assert.equal(search('access202@').items[0].user_id, id(202), 'Search reaches beyond first 100');
  assert.equal(search('%').items.length, 0, 'Search treats wildcards as literal text');
  for (const fixture of ['employee_access_staging_fixture', 'employee_access_staging_checks']) {
    const result = sql(source(`supabase/overlays/${fixture}.sql`).replaceAll('client_01M51GRQJVKXFZ98RG21MK7J64', client));
    if (fixture.endsWith('checks')) assert.equal(result, 't');
  }
  const counts = sql('select count(*) from portal_identity_private.employee_access_receipts;select count(*) from portal_identity_private.employee_group_members');
  sql(source('supabase/overlays/employee_access_direct_save_v1.rollback.sql'));
  assert.equal(sql("select pg_get_functiondef('portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)'::regprocedure)"), directoryRpc);
  assert.equal(sql("select pg_get_functiondef('portal_identity_private.employee_access_replace_v1(uuid,jsonb)'::regprocedure)"), originalReplace);
  assert.equal(sql('select count(*) from portal_identity_private.employee_access_receipts;select count(*) from portal_identity_private.employee_group_members'), counts);
  assert.throws(() => command(input(2, [])), /./, 'Rollback restores the prior validation');
  sql(source('supabase/overlays/employee_access_directory_v2.rollback.sql'));
  assert.equal(sql("select pg_get_functiondef('portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)'::regprocedure)"), originalRpc);
  assert.equal(sql('select count(*) from portal_identity_private.employee_access_receipts;select count(*) from portal_identity_private.employee_group_members'), counts);
  sql(source('supabase/overlays/employee_access_v1.rollback.sql'));
  assert.throws(() => call('employee_access_snapshot_v1'));
  assert.equal(sql('select count(*) from portal_identity_private.employee_access_receipts;select count(*) from portal_identity_private.employee_group_members'), counts);
  assert.equal(fingerprint(), before, 'All public/member functions and grants unchanged');
  console.log('PASS: employee access gates, replacement/removal, stale edits, exact retries, last-admin protection, groups, history, private hints and retaining rollback.');
} catch (error) {
  console.error(errorOutput(error, 'stderr') || error); process.exitCode = 1;
} finally { await room.stop(); }
