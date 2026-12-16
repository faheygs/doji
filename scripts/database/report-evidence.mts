// Synthetic metadata in the owned, network-disabled PostgreSQL clean room only.
// Hosted Storage byte preservation requires a separate API-level qualification.
import assert from 'node:assert/strict';
import { source } from './integration.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';

export function verifyReportEvidence(
  sql: (s: string) => string,
  call: (
    actor: string,
    name: string,
    args: Record<string, unknown>,
  ) => {
    ok: boolean;
    result?: unknown;
  },
) {
  const id = (n: number) => `99420000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const subject = '99010000-0000-4000-8000-000000000002';
  const reporter = '99010000-0000-4000-8000-000000000001';
  const path = `${subject}/preservation-test.jpg`;
  sql(source('supabase/overlays/report_evidence_preservation_v1.sql'));
  sql(source('supabase/overlays/report_evidence_reads_v1.sql'));
  assert.equal(sql('select capture_enabled from report_evidence_private.settings'), 'f');
  sql(`update report_evidence_private.settings set capture_enabled=true,presentation_enabled=true;
    insert into public.challenges(id,title,description,type,category)
    values('${id(4)}','Synthetic evidence','Offline fixture','photo','creative');
    insert into public.daily_events(id,challenge_id,fires_at,window_minutes)
    values('${id(5)}','${id(4)}',now()-interval '1 minute',10);
    insert into public.user_events(id,user_id,daily_event_id,status,expires_at)
    values('${id(6)}','${subject}','${id(5)}','completed',now()+interval '9 minutes');
    insert into public.media_upload_intents(user_id,user_event_id,idempotency_key,slot,object_path,content_type,committed_at)
    values('${subject}','${id(6)}','synthetic-evidence-key','photo','${path}','image/jpeg',now());
    insert into storage.objects(id,bucket_id,name,version,metadata,owner_id)
    values('${id(1)}','post-media','${path}','synthetic-v1',
    '{"size":123,"mimetype":"image/jpeg"}','${subject}');
    insert into public.posts(id,user_id,user_event_id,daily_event_id,idempotency_key,caption,photo_url,type,visibility)
    values('${id(2)}','${subject}','${id(6)}','${id(5)}','synthetic-evidence-key','Original synthetic caption',
    'https://test.invalid/storage/v1/object/public/post-media/${path}','photo','public');
    insert into public.reports(id,reporter_id,reported_user_id,post_id,target_kind,reason,reason_detail,notes)
    values('${id(3)}','${reporter}','${subject}','${id(2)}','post','other','other','Synthetic complaint');
    insert into public.admin_report_triage(report_id,assigned_to,assigned_at)
    values('${id(3)}','${staff(1)}',now()) on conflict(report_id) do update set assigned_to=excluded.assigned_to;`);
  const read = () => {
    const result = call(staff(1), 'get_admin_report_case_v3', { p_report_id: id(3) });
    assert.equal(result.ok, true, JSON.stringify(result));
    return result.result as {
      evidence: { caption: string };
      media_manifest: {
        source: string;
        original_available: boolean;
        items: { availability: string; path: string | null }[];
      };
    };
  };
  assert.equal(read().media_manifest.source, 'report_intake');
  assert.equal(read().media_manifest.items[0]?.availability, 'available');
  sql(`update public.posts set caption='Edited after reporting' where id='${id(2)}'`);
  assert.equal(read().evidence.caption, 'Original synthetic caption');
  assert.equal(sql(`select public.moderation_media_is_frozen_v1('post-media','${path}')`), 't');
  sql(`delete from public.posts where id='${id(2)}'`);
  assert.equal(sql(`select post_id is null from public.reports where id='${id(3)}'`), 't');
  assert.equal(read().media_manifest.original_available, false);
  assert.equal(read().media_manifest.items[0]?.path, path);
  assert.equal(read().evidence.caption, 'Original synthetic caption');
  sql(`insert into public.moderation_decisions(id,report_id,affected_user_id,content_kind,content_id,
    action,policy_code,severity,rationale,user_notice,decided_by,state)
    values('${id(7)}','${id(3)}','${subject}','post','${id(2)}','no_violation','no_violation','none',
    'Synthetic historical decision','Synthetic notice','${staff(1)}','reversed');
    insert into public.moderation_appeals(id,decision_id,user_id,statement,status)
    values('${id(8)}','${id(7)}','${subject}','Synthetic historical appeal','reversed');`);
  for (const state of ['pending', 'upheld', 'reversed']) {
    sql(`update public.moderation_appeals set status='${state}' where id='${id(8)}'`);
    const appeal = call(staff(1), 'get_admin_appeal_case_v1', { p_appeal_id: id(8) });
    assert.equal(appeal.ok, true, JSON.stringify(appeal));
    const reportCase = (appeal.result as { report_case: ReturnType<typeof read> }).report_case;
    assert.equal(reportCase.evidence.caption, 'Original synthetic caption');
    assert.equal(reportCase.media_manifest.source, 'report_intake');
    assert.equal(reportCase.media_manifest.original_available, false);
    assert.equal(reportCase.media_manifest.items[0]?.availability, 'available');
  }
  assert.equal(sql(`select public.claim_media_cleanup_v1('post-media',array['${path}'])`), '[]');
  assert.equal(
    sql(
      `select count(*) from public.claim_media_cleanup_candidates_v1('pending',100) where object_path='${path}'`,
    ),
    '0',
  );
  assert.equal(
    sql(`begin;set local role authenticated;
      set local request.jwt.claims='{"sub":"${subject}","role":"authenticated"}';
      select count(*) from storage.objects where bucket_id='post-media' and name='${path}';rollback;`),
    '0',
    'Deleting the post does not keep media visible to its member owner',
  );
  sql(`update public.reports set status='dismissed' where id='${id(3)}'`);
  assert.equal(
    read().media_manifest.items[0]?.availability,
    'available',
    'Closure retains appeal evidence',
  );
  sql(`update public.moderation_appeals set status='pending' where id='${id(8)}';
    delete from auth.users where id='${subject}';`);
  assert.equal(
    sql(`select status from public.moderation_appeals where id='${id(8)}'`),
    'closed_account_deleted',
  );
  assert.equal(read().media_manifest.items[0]?.availability, 'available');
  assert.equal(read().evidence.caption, 'Original synthetic caption');
  const deletedAccountAppeal = call(staff(1), 'get_admin_appeal_case_v1', { p_appeal_id: id(8) });
  assert.equal(deletedAccountAppeal.ok, true);
  assert.equal(
    (deletedAccountAppeal.result as { report_case: ReturnType<typeof read> }).report_case
      .media_manifest.items[0]?.availability,
    'available',
    'Authorized appeal read retains the exact media after account deletion',
  );
  assert.equal(sql(`select public.claim_media_cleanup_v1('post-media',array['${path}'])`), '[]');
  // A changed object at the same path is not the reported version.
  sql(`update storage.objects set version='replacement' where id='${id(1)}'`);
  assert.equal(read().media_manifest.items[0]?.availability, 'object_missing');
  assert.equal(read().media_manifest.items[0]?.path, null);
  sql(`update storage.objects set version='synthetic-v1' where id='${id(1)}'`);
  sql(`update public.admin_report_triage set queue='restricted_safety' where report_id='${id(3)}'`);
  assert.equal(call(staff(2), 'get_admin_report_case_v3', { p_report_id: id(3) }).ok, false);
  assert.equal(
    sql(`select restricted from report_evidence_private.snapshots where report_id='${id(3)}'`),
    't',
  );
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'doji_employee',
    'doji_staging_development',
  ]) {
    assert.equal(
      sql(`select has_table_privilege('${role}','report_evidence_private.snapshots','select')`),
      'f',
    );
    assert.equal(
      sql(
        `select has_function_privilege('${role}','report_evidence_private.present(jsonb)','execute')`,
      ),
      'f',
    );
  }
  assert.throws(
    () => sql(`delete from public.reports where id='${id(3)}'`),
    'Report purge cannot orphan evidence',
  );
  sql(source('supabase/overlays/report_evidence_preservation_v1.rollback.sql'));
  assert.equal(read().media_manifest.source, 'current_content');
  assert.equal(sql(`select public.moderation_media_is_frozen_v1('post-media','${path}')`), 't');
  assert.equal(sql(`select public.claim_media_cleanup_v1('post-media',array['${path}'])`), '[]');
  console.log(
    'PASS: intake snapshot, edit/delete survival, cleanup hold, member privacy, identity mismatch, closure retention, restricted read and retaining rollback',
  );
}
