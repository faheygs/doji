import assert from 'node:assert/strict';
import { source } from './integration.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';

type Context = {
  actor: { id: string; name: string } | null;
  statement: string | null;
  reason: string | null;
  decision_id: string | null;
  reviewer: { id: string; name: string } | null;
  reviewed_at: string | null;
};
type Item = { id: string; report_id: string; at: string; context: Context };
type Response = { ok: boolean; result?: { items: Item[]; contract_version: number } };
export function verifyReportHistoryContext(
  sql: (query: string) => string,
  call: (actor: string, name: string, args: Record<string, unknown>) => Response,
) {
  const id = (n: number) => `99330000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const snapshot = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
 from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)
 and p.proname<>'admin_report_user_history_v2'`);
  const before = snapshot();
  sql(source('supabase/overlays/report_user_history_v2.sql'));
  sql(source('supabase/overlays/report_user_history_development_v2.sql'));
  const read = (actor = staff(2), args: Record<string, unknown> = {}) =>
    call(actor, 'admin_report_user_history_v2', { p_report_id: id(1), ...args });
  assert.equal(read().ok, false, 'Context gate starts disabled');
  sql('update report_history_private.settings set context_enabled=true');
  assert.equal(read().result!.contract_version, 2);
  const first = read().result!.items;
  assert.equal(first.length, 21);
  const own = (rows: Item[]) => rows.filter((row) => row.id.startsWith('99330000-'));
  assert.ok(first.every((row) => row.context.actor === null || !('email' in row.context.actor)));
  assert.ok(first.every((row) => ![id(24), id(25)].includes(row.id)));
  const combined: Item[] = [];
  let batch = first;
  for (let page = 0; page < 100; page++) {
    combined.push(...batch.slice(0, 20));
    if (batch.length <= 20) break;
    assert.ok(page < 99, 'Pagination must terminate');
    const cursor = batch[19]!;
    batch = read(staff(2), { p_before_at: cursor.at, p_before_id: cursor.id }).result!.items;
  }
  assert.equal(new Set(combined.map((row) => row.id)).size, combined.length);
  assert.equal(own(combined).length, 23);
  assert.ok(own(combined).every((row) => row.context.statement === 'Private synthetic statement'));
  assert.ok(
    own(combined).every((row) => row.context.actor?.id === '99010000-0000-4000-8000-000000000001'),
  );
  assert.ok(combined.every((row) => ![id(24), id(25)].includes(row.id)));
  const decision = read(staff(2), { p_kind: 'decision' }).result!.items.find(
    (row) => row.id === id(30),
  )!;
  assert.equal(decision.context.reason, 'Synthetic private reason');
  assert.equal(decision.context.actor?.id, staff(1));
  assert.ok(decision.context.actor?.name);
  assert.equal(decision.context.decision_id, id(30));
  sql(`update public.moderation_appeals set reviewed_by='${staff(2)}',reviewed_at='2026-12-03T12:45:00Z',
 review_reason='Synthetic appeal changed the original finding' where id='${id(40)}'`);
  const appeal = read(staff(2), { p_kind: 'appeal' }).result!.items.find(
    (row) => row.id === id(40),
  )!;
  assert.equal(appeal.context.decision_id, id(30));
  assert.equal(appeal.context.statement, 'Synthetic private appeal statement');
  assert.equal(appeal.context.reason, 'Synthetic appeal changed the original finding');
  assert.equal(appeal.context.reviewer?.id, staff(2));
  assert.equal(Date.parse(appeal.context.reviewed_at!), Date.parse('2026-12-03T12:45:00Z'));
  assert.equal(read(staff(2), { p_report_id: id(24) }).ok, false);
  assert.ok(read(staff(1), { p_kind: 'decision' }).result!.items.some((row) => row.id === id(31)));
  assert.ok(!read(staff(2), { p_kind: 'appeal' }).result!.items.some((row) => row.id === id(41)));
  for (const args of [
    { p_limit: 21 },
    { p_kind: 'unknown' },
    { p_before_id: id(1) },
    { p_report_id: id(999) },
  ])
    assert.equal(read(staff(2), args).ok, false);
  assert.equal(read(staff(3)).ok, false, 'Unauthorized persona denied');
  sql(`update public.admin_employees set status='disabled' where id='${staff(2)}'`);
  assert.equal(read().ok, false, 'Revocation rechecked');
  sql(`update public.admin_employees set status='active' where id='${staff(2)}'`);
  sql(`update public.moderation_decisions set decided_by=null where id='${id(30)}'`);
  assert.equal(
    read(staff(2), { p_kind: 'decision' }).result!.items.find((row) => row.id === id(30))!.context
      .actor,
    null,
  );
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
        `select has_function_privilege('${role}','public.admin_report_user_history_v2(uuid,text,timestamptz,uuid,integer)','execute')`,
      ),
      'f',
    );
  assert.equal(
    snapshot(),
    before,
    'All existing function bodies and grants, including member contracts, unchanged',
  );
  const retained =
    sql(`select md5(jsonb_build_array((select jsonb_agg(to_jsonb(r)) from public.reports r),
 (select jsonb_agg(to_jsonb(d)) from public.moderation_decisions d),(select jsonb_agg(to_jsonb(a)) from public.moderation_appeals a))::text)`);
  sql(source('supabase/overlays/report_user_history_v2.rollback.sql'));
  assert.equal(read().ok, false, 'Rollback disables only context');
  assert.equal(
    call(staff(2), 'admin_report_user_history_v1', { p_report_id: id(1) }).ok,
    true,
    'v1 retained',
  );
  assert.equal(
    sql(`select md5(jsonb_build_array((select jsonb_agg(to_jsonb(r)) from public.reports r),
 (select jsonb_agg(to_jsonb(d)) from public.moderation_decisions d),(select jsonb_agg(to_jsonb(a)) from public.moderation_appeals a))::text)`),
    retained,
  );
  console.log(
    'PASS: context attribution, rationale, exact appeal links, dates, permissions, bounds, missing actors, member isolation and retaining rollback',
  );
}
