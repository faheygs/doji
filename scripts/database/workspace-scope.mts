import assert from 'node:assert/strict';
import { buildWorkspaceScopedReads } from '../build-workspace-scoped-reads.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';
type Page = {
  workspace?: string;
  items: { id: string; kind: string; assigned_to: string }[];
  authorized_queues: string[];
  next_cursor: { at: string; key: string } | null;
};
export function verifyWorkspaceScope(
  sql: (q: string) => string,
  call: (
    actor: string,
    name: string,
    args: Record<string, unknown>,
  ) => { ok: boolean; result?: unknown },
) {
  const names = [
    'get_admin_staff_work_page_conversation_v1',
    'get_admin_personal_work_page_conversation_v1',
  ];
  const definitions = JSON.parse(
    sql(`select jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid)))
 from pg_proc where pronamespace='public'::regnamespace and proname in ('${names.join("','")}')`),
  );
  const acl = () =>
    sql(
      `select jsonb_agg(jsonb_build_array(proname,proowner,proacl) order by proname) from pg_proc where proname in ('${names.join("','")}')`,
    );
  const grants = acl();
  const patch = buildWorkspaceScopedReads(definitions);
  const business = '99330000-0000-4000-8000-000000000001';
  const suggestion = '99330000-0000-4000-8000-000000000002';
  sql(`update business_private.settings set enabled=true,application_terms_version='synthetic',privacy_version='synthetic';
 insert into business_private.accounts(id) values('${business}');
 insert into business_private.applications(id,applicant_id,state,created_at) values('${business}','${business}','pending','1999-01-01');
 insert into public.challenge_suggestions(id,user_id,kind,body,body_hash,status,created_at)
 values('${suggestion}','99010000-0000-4000-8000-000000000001','question','Synthetic workspace question',md5('Synthetic workspace question'),'pending','2000-01-01');
 insert into staff_workflow_private.ownership(kind,case_id,assigned_to) values
 ('suggestion','${suggestion}','${staff(1)}'),('business_application','${business}','${staff(1)}');`);
  const args = { p_kind: 'all', p_state: 'all', p_limit: 25, p_after_at: null, p_after_key: null };
  const originals = names.map((name) => call(staff(1), name, args));
  assert.ok(originals.every((r) => r.ok));
  assert.ok((originals[1]!.result as Page).items.some((r) => r.kind === 'business_application'));
  sql(patch.apply);
  assert.throws(() => sql(patch.apply), 'Repeated patch cannot overwrite a changed function');
  assert.equal(acl(), grants);
  names.forEach((name, i) => {
    assert.deepEqual(call(staff(1), name, args), originals[i], 'Global compatibility unchanged');
    const moderation = call(staff(1), name, {
      ...args,
      p_kind: 'workspace_moderation',
      p_limit: 1,
    });
    assert.equal(moderation.ok, true, JSON.stringify(moderation));
    const page = moderation.result as Page;
    assert.equal(page.workspace, 'moderation');
    assert.equal(page.items[0]?.id, suggestion, 'Scope filters before the first page limit');
    assert.ok(page.next_cursor, 'Remaining moderation work has a cursor');
    assert.ok(!page.authorized_queues.includes('business_application'));
    const next = call(staff(1), name, {
      ...args,
      p_kind: 'workspace_moderation',
      p_after_at: page.next_cursor!.at,
      p_after_key: page.next_cursor!.key,
    });
    assert.equal(next.ok, true);
    assert.ok(
      (next.result as Page).items.every((r) =>
        ['report', 'appeal', 'suggestion', 'external_intake'].includes(r.kind),
      ),
    );
    const businessPage = call(staff(1), name, { ...args, p_kind: 'workspace_business' });
    assert.equal(businessPage.ok, true);
    assert.deepEqual(
      (businessPage.result as Page).items.map((r) => r.id),
      [business],
    );
    const denied = call(staff(2), name, { ...args, p_kind: 'workspace_business' });
    assert.equal(denied.ok, true);
    assert.equal(
      (denied.result as Page).items.length,
      0,
      'Workspace selection grants no business permission',
    );
  });
  sql(patch.rollback);
  names.forEach((name, i) => assert.deepEqual(call(staff(1), name, args), originals[i]));
  assert.equal(acl(), grants);
  console.log(
    'PASS: workspace-scoped reads, pre-limit keyset pagination, ownership, permission isolation, global compatibility and rollback',
  );
}
