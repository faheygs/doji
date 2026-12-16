import assert from 'node:assert/strict';
import { employeeIdeaQueueState, ideaQueueDispatcher } from '../employee-idea-queue-state.mts';
import { employeeRecordReferences } from '../employee-record-references.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';
import { quote } from './integration.mts';

/** Only called in the owned network-disabled moderation fixture. */
export function verifyEmployeeIdeaQueueState(sql: (query: string) => string, member: string) {
  const definition = () => sql(`select pg_get_functiondef('${ideaQueueDispatcher}'::regprocedure)`);
  const references = employeeRecordReferences(definition());
  sql(references.install);
  const original = definition();
  const candidate = employeeIdeaQueueState(original);
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||p.proowner::text||coalesce(p.proacl::text,''),'' order by p.oid))
    from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace,'storage'::regnamespace,'staff_workflow_private'::regnamespace)`);
  const before = fingerprint();
  const acl = sql(
    `select proacl::text from pg_proc where oid='${ideaQueueDispatcher}'::regprocedure`,
  );
  sql(candidate.validate);
  assert.equal(definition(), original, 'Rehearsal rolls back exactly');
  sql(candidate.install);
  assert.equal(fingerprint(), before, 'No public/member/storage/assignment functions changed');
  assert.equal(
    sql(`select proacl::text from pg_proc where oid='${ideaQueueDispatcher}'::regprocedure`),
    acl,
  );
  const id = (n: number) => `99780000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  sql(`insert into public.challenge_suggestions(id,user_id,kind,body,body_hash,options,status,created_at)
    select ('99780000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'${member}','question','Synthetic queue state '||n,
      'queue-state-'||n,'[]',case when n=1 then 'approved' when n=2 then 'rejected' else 'pending' end,'2090-01-01T00:00:00.123456Z'
    from generate_series(1,8)n;
    insert into staff_workflow_private.ownership(kind,case_id,assigned_to) values
      ('suggestion','${id(1)}','${staff(1)}'),('suggestion','${id(2)}','${staff(1)}'),
      ('suggestion','${id(6)}',null),('suggestion','${id(7)}','${staff(1)}');`);
  const client = 'client_01M3T5GJM7JZVQQ7CGHNJD0QMZ';
  const invoke = (
    args: object,
    opts: { mfa?: boolean; subject?: string; audience?: string } = {},
  ) =>
    JSON.parse(
      sql(`begin;set local role doji_employee_application;
    select portal_identity_private.employee_rpc_v1('https://api.workos.com/user_management/${client}',
    ${quote(opts.audience ?? client)},${quote(opts.subject ?? 'user_dev_1')},'session_queue_state',${opts.mfa ?? true},
    'get_admin_editorial_page_v1',${quote(JSON.stringify(args))}::jsonb);rollback;`),
    );
  const args = {
    p_kind: 'suggestions',
    p_limit: 5,
    p_before_at: null,
    p_before_id: null,
    p_filter: 'all',
  };
  const page = invoke(args);
  assert.equal(page.items.length, 5);
  assert.deepEqual(
    page.items.map((r: { id: string }) => r.id),
    [8, 7, 6, 5, 4].map(id),
  );
  assert.deepEqual(
    page.items.map((r: { review_state: string }) => r.review_state),
    ['pending', 'in_progress', 'pending', 'pending', 'pending'],
  );
  const next = invoke({
    ...args,
    p_before_at: page.next_cursor.at,
    p_before_id: page.next_cursor.id,
  });
  assert.deepEqual(
    next.items.slice(0, 3).map((r: { id: string; review_state: string }) => [r.id, r.review_state]),
    [
      [id(3), 'pending'],
      [id(2), 'rejected'],
      [id(1), 'approved'],
    ],
  );
  for (const filter of ['approved', 'rejected', 'pending'])
    assert.ok(
      invoke({ ...args, p_filter: filter }).items.every(
        (r: { status: string }) => r.status === filter,
      ),
    );
  sql(
    `update staff_workflow_private.ownership set assigned_to='${staff(2)}' where kind='suggestion' and case_id='${id(6)}'`,
  );
  assert.equal(
    invoke(args).items[2].review_state,
    'in_progress',
    'Fresh read follows saved ownership',
  );
  const sourceStates = sql(
    `select jsonb_agg(status order by id) from public.challenge_suggestions where id between '${id(1)}' and '${id(8)}'`,
  );
  assert.deepEqual(JSON.parse(sourceStates), [
    'approved',
    'rejected',
    'pending',
    'pending',
    'pending',
    'pending',
    'pending',
    'pending',
  ]);
  for (const opts of [
    { mfa: false },
    { subject: 'unknown_employee' },
    { subject: 'user_dev_2' },
    { audience: 'wrong' },
  ])
    assert.throws(() => invoke(args, opts), /./);
  for (const invalid of [
    { p_limit: 0 },
    { p_limit: 51 },
    { p_filter: 'in_progress' },
    { p_before_id: id(6) },
  ])
    assert.throws(() => invoke({ ...args, ...invalid }), /./);
  assert.ok(
    invoke({ ...args, p_kind: 'announcements' }).items.every(
      (r: object) => !Object.hasOwn(r, 'review_state'),
    ),
  );
  for (const role of ['anon', 'authenticated', 'service_role', 'doji_employee', 'doji_business'])
    assert.equal(
      sql(`select has_function_privilege('${role}','${ideaQueueDispatcher}','execute')`),
      'f',
    );
  assert.throws(() => sql(candidate.install), /./, 'Drift prevents repeated install');
  sql(candidate.rollback);
  assert.equal(definition(), original);
  assert.equal(fingerprint(), before);
  assert.ok(invoke(args).items.every((r: object) => !Object.hasOwn(r, 'review_state')));
  assert.equal(
    sql(
      `select jsonb_agg(status order by id) from public.challenge_suggestions where id between '${id(1)}' and '${id(8)}'`,
    ),
    sourceStates,
  );
  assert.equal(
    sql(
      `select assigned_to from staff_workflow_private.ownership where kind='suggestion' and case_id='${id(6)}'`,
    ),
    staff(2),
  );
  // Disposable fixtures must not influence the outer suite's retained-history assertions.
  sql(`delete from staff_workflow_private.ownership where kind='suggestion' and case_id between '${id(1)}' and '${id(8)}';
    delete from public.challenge_suggestions where id between '${id(1)}' and '${id(8)}';`);
  sql(references.rollback);
  console.log(
    'PASS: employee queue assignment/terminal states, bounded tied cursors/filters, denied roles/MFA, unchanged member contracts and retaining rollback.',
  );
}
