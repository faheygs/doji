// Synthetic fixtures inside the caller's network-disabled clean room only.
import assert from 'node:assert/strict';
import { source } from './integration.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';
import { verifyReportHistoryContext } from './report-history-context.mts';

type Row = { id: string; report_id: string; at: string; state: string; reference: string };
type Result = { ok: boolean; result?: { items: Row[]; subject_id: string } };
export function verifyReportUserHistory(
  sql: (s: string) => string,
  call: (actor: string, name: string, args: Record<string, unknown>) => Result,
) {
  const id = (n: number) => `99330000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const subject = '99010000-0000-4000-8000-000000000002';
  const reporter = '99010000-0000-4000-8000-000000000001';
  const fingerprint = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
   from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)
   and p.proname<>'admin_report_user_history_v1'`);
  const before = fingerprint();
  sql(source('supabase/overlays/report_user_history_v1.sql'));
  sql(source('supabase/overlays/report_user_history_development_v1.sql'));
  sql(`insert into public.reports(id,reporter_id,reported_user_id,target_kind,reason,reason_detail,notes,created_at)
   select ('99330000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'${reporter}','${subject}',
    'account','other','other','Private synthetic statement', '2026-12-03T12:00:00Z' from generate_series(1,25)n;
   insert into public.admin_report_triage(report_id,queue) values('${id(24)}','restricted_safety'),('${id(25)}','restricted_safety')
   on conflict(report_id) do update set queue=excluded.queue;
   insert into public.moderation_decisions(id,report_id,affected_user_id,content_kind,action,policy_code,severity,rationale,user_notice,decided_by,state)
   values('${id(30)}','${id(1)}','${subject}','account','no_violation','no_violation','none','Synthetic private reason','Synthetic member notice','${staff(1)}','reversed'),
    ('${id(31)}','${id(24)}','${subject}','account','quarantine','other','level_1','Synthetic private reason','Synthetic member notice','${staff(1)}','active');
   insert into public.moderation_appeals(id,decision_id,user_id,statement,status) values
    ('${id(40)}','${id(30)}','${subject}','Synthetic private appeal statement','reversed'),
    ('${id(41)}','${id(31)}','${subject}','Synthetic private appeal statement','pending');`);
  const read = (actor = staff(2), args: Record<string, unknown> = {}) =>
    call(actor, 'admin_report_user_history_v1', { p_report_id: id(1), ...args });
  assert.equal(read().ok, false, 'Disabled admission');
  sql('update report_history_private.settings set enabled=true');
  const first = read();
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(first.result!.subject_id, subject);
  assert.equal(first.result!.items.length, 21, '20 plus one lookahead only');
  for (const row of first.result!.items) {
    assert.match(row.reference, /^RPT-\d{4,19}$/);
    assert.ok(![id(24), id(25)].includes(row.id), 'Restricted records omitted');
    assert.deepEqual(
      Object.keys(row).sort(),
      ['id', 'report_id', 'reference', 'at', 'state', 'policy', 'action', 'severity'].sort(),
    );
  }
  let batch = first.result!.items;
  const combined: Row[] = [];
  for (let page = 0; page < 100; page++) {
    combined.push(...batch.slice(0, 20));
    if (batch.length <= 20) break;
    assert.ok(page < 99, 'Synthetic fixture pagination must terminate');
    const cursor = batch[19]!;
    const next = read(staff(2), { p_before_at: cursor.at, p_before_id: cursor.id });
    assert.equal(next.ok, true);
    batch = next.result!.items;
  }
  assert.equal(
    new Set(combined.map((row) => row.id)).size,
    combined.length,
    'No duplicate at timestamp ties',
  );
  for (let n = 1; n <= 23; n++)
    assert.ok(
      combined.some((row) => row.id === id(n)),
      'No skipped tie',
    );
  assert.equal(read(staff(2), { p_report_id: id(24) }).ok, false, 'Restricted anchor denied');
  assert.equal(read(staff(1), { p_report_id: id(24) }).ok, true, 'Authorized restricted reviewer');
  assert.equal(read(staff(3)).ok, false, 'No developer persona grant');
  assert.equal(read(staff(2), { p_report_id: id(999) }).ok, false, 'No arbitrary subject lookup');
  for (const args of [
    { p_limit: 21 },
    { p_limit: 0 },
    { p_kind: 'everything' },
    { p_kind: null },
    { p_before_id: id(1) },
    { p_before_at: 'infinity', p_before_id: id(1) },
  ])
    assert.equal(read(staff(2), args).ok, false, 'Malformed bounds rejected');
  const decisions = read(staff(2), { p_kind: 'decision' }).result!.items;
  assert.ok(decisions.some((row) => row.id === id(30) && row.state === 'reversed'));
  assert.ok(!decisions.some((row) => row.id === id(31)));
  const appeals = read(staff(2), { p_kind: 'appeal' }).result!.items;
  assert.equal(appeals.find((row) => row.id === id(40))?.state, 'reversed');
  assert.ok(!appeals.some((row) => row.id === id(41)));
  assert.ok(read(staff(1), { p_kind: 'appeal' }).result!.items.some((row) => row.id === id(41)));
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'doji_business',
    'doji_employee_application',
    'doji_staging_development',
  ])
    assert.equal(
      sql(
        `select has_function_privilege('${role}','public.admin_report_user_history_v1(uuid,text,timestamptz,uuid,integer)','execute')`,
      ),
      'f',
    );
  sql(`update public.admin_employees set status='disabled' where id='${staff(2)}'`);
  assert.equal(read().ok, false, 'Employee revocation rechecked');
  sql(`update public.admin_employees set status='active' where id='${staff(2)}'`);
  assert.equal(fingerprint(), before, 'Existing function bodies and grants unchanged');
  verifyReportHistoryContext(sql, call as Parameters<typeof verifyReportHistoryContext>[1]);
  const retained = sql(
    `select jsonb_build_array((select count(*) from public.reports),(select count(*) from public.moderation_decisions),(select count(*) from public.moderation_appeals))`,
  );
  sql(source('supabase/overlays/report_user_history_v1.rollback.sql'));
  assert.equal(read().ok, false, 'Retaining rollback denies route');
  assert.equal(
    sql(
      `select jsonb_build_array((select count(*) from public.reports),(select count(*) from public.moderation_decisions),(select count(*) from public.moderation_appeals))`,
    ),
    retained,
  );
  console.log(
    'PASS: bounded subject history, restricted visibility, stable keyset pages, reversal states, member denial, revocation and retaining rollback',
  );
}
