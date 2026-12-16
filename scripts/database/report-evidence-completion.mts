import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { source } from './integration.mts';
import { developmentFixtureId as staff } from './admin-development-fixture.mts';

// Extends verifyReportEvidence's retained, deleted-target fixture in the same
// owned offline database. Storage rows here are synthetic metadata, not byte proof.
export function verifyEvidenceCompletion(
  sql: (query: string) => string,
  call: (
    actor: string,
    name: string,
    args: Record<string, unknown>,
  ) => { ok: boolean; result?: unknown },
) {
  const id = (n: number) => `99420000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const report = id(3),
    decision = id(7),
    job = id(9),
    archive = id(10),
    request = id(11);
  for (const name of [
    'safety_removal_conversation_v1',
    'safety_removal_reply_workflow_v1',
    'safety_removal_ownership_v1',
  ])
    sql(source(`supabase/overlays/${name}.sql`));
  sql('update safety_conversation_private.settings set enabled=true');
  sql(source('supabase/overlays/moderation_media_closure_v1.sql'));
  const check = `select public.report_media_revocation_complete_v1('${report}')`;
  const before = sql(
    "select md5(pg_get_functiondef('public.report_media_revocation_complete_v1(uuid)'::regprocedure))",
  );
  const otherFunctions = () =>
    sql(`select md5(string_agg(pg_get_functiondef(p.oid)||coalesce(p.proacl::text,''),'' order by p.oid))
    from pg_proc p where p.prokind='f' and p.pronamespace in ('public'::regnamespace,'auth'::regnamespace)
    and p.proname not in ('report_media_revocation_complete_v1','admin_safety_removal_command_v1')`);
  const functionsBefore = otherFunctions();
  sql(`update public.admin_report_triage set queue='moderation' where report_id='${report}';
    update public.moderation_decisions set state='active',action='remove_content' where id='${decision}';
    update public.reports set status='actioned' where id='${report}';
    insert into storage.buckets(id,name,public) values('moderation-evidence','moderation-evidence',false) on conflict do nothing;
    insert into storage.objects(id,bucket_id,name,version,metadata)
    values('${archive}','moderation-evidence','${job}/original','archive-v1','{"size":123,"mimetype":"image/jpeg"}');
    insert into public.moderation_media_objects(id,bucket,object_path,original,archive_proof,phase,revoked_at)
    select '${job}',a.bucket,a.object_path,a.original,
      jsonb_build_object('sha256',repeat('a',64),'size',123,'evidenceIdentity',
        jsonb_build_object('id','${archive}','version','archive-v1','size',123,'mime','image/jpeg')),
      'revoked',now() from report_evidence_private.assets a where a.report_id='${report}';
    insert into public.moderation_media_decisions(object_id,decision_id,slot,original_url)
    select '${job}','${decision}',slot,'https://test.invalid/storage/v1/object/public/post-media/'||object_path
    from report_evidence_private.assets where report_id='${report}';
    update storage.objects set name=name||'.offline-absent' where id='${id(1)}';
    insert into public.safety_removal_cases(id,token_hash,request_hash,request,queue,priority,state,deadline_at,assigned_to,report_id)
    values('${request}',repeat('b',64),'synthetic','{"statement":"Synthetic preserved photo removal"}',
      'moderation','normal','reviewing','2030-01-01','${staff(1)}','${report}');`);
  assert.equal(sql(check), 'f', 'Reproduce deleted-post completion failure');
  sql(source('supabase/overlays/report_evidence_completion_v1.sql'));
  assert.equal(
    otherFunctions(),
    functionsBefore,
    'No other public/member/auth functions or grants changed',
  );
  assert.equal(
    sql(check),
    't',
    'Deleted post with exact retained archive and verified revocation completes',
  );
  const probe = (change: string, expected: boolean, label: string) =>
    assert.equal(sql(`begin;${change};${check};rollback;`), expected ? 't' : 'f', label);
  probe(
    `delete from public.moderation_media_decisions where decision_id='${decision}';
    delete from report_evidence_private.assets where report_id='${report}';
    delete from report_evidence_private.snapshots where report_id='${report}'`,
    false,
    'No intake is unknown, not text-only',
  );
  probe(
    `delete from public.moderation_media_decisions where decision_id='${decision}';
    delete from report_evidence_private.assets where report_id='${report}'`,
    true,
    'Captured zero-media post needs no photo jobs',
  );
  probe(
    `update public.moderation_decisions set state='reversed' where id='${decision}'`,
    false,
    'Reversed decision',
  );
  probe(
    `update public.moderation_decisions set action='quarantine' where id='${decision}'`,
    false,
    'Quarantine is not final removal',
  );
  probe(
    `update report_evidence_private.snapshots set target_id='${id(99)}' where report_id='${report}'`,
    false,
    'Wrong target',
  );
  probe(
    `update report_evidence_private.snapshots set evidence='{}' where report_id='${report}'`,
    false,
    'Missing preserved target proof',
  );
  probe(
    `update report_evidence_private.assets set original=null,gap='object_missing' where report_id='${report}'`,
    false,
    'Capture gap',
  );
  probe(
    `insert into public.moderation_media_gaps values('${decision}','photo','noncanonical_reference',now())`,
    false,
    'Decision gap',
  );
  probe(
    `delete from public.moderation_media_decisions where decision_id='${decision}'`,
    false,
    'Missing job link',
  );
  probe(
    `update public.moderation_media_decisions set slot='video' where decision_id='${decision}'`,
    false,
    'Wrong slot despite same count',
  );
  probe(
    `update public.moderation_media_decisions set original_url='wrong' where decision_id='${decision}'`,
    false,
    'Wrong source URL',
  );
  probe(
    `update public.moderation_media_objects set original='{}' where id='${job}'`,
    false,
    'Wrong original identity',
  );
  for (const phase of ['pending', 'archived', 'origin_removed', 'needs_attention', 'restored'])
    probe(
      `update public.moderation_media_objects set phase='${phase}' where id='${job}'`,
      false,
      phase,
    );
  probe(
    `update public.moderation_media_objects set desired='restored' where id='${job}'`,
    false,
    'Restoration pending',
  );
  probe(
    `update public.moderation_media_objects set revoked_at=null where id='${job}'`,
    false,
    'No revocation receipt',
  );
  probe(
    `update public.moderation_media_objects set archive_proof=null where id='${job}'`,
    false,
    'No archive proof',
  );
  probe(
    `update storage.objects set version='replacement' where id='${archive}'`,
    false,
    'Archive identity mismatch',
  );
  probe(
    `update storage.objects set name=name||'.offline-absent' where id='${archive}'`,
    false,
    'Archive absent',
  );
  probe(
    `insert into storage.objects(bucket_id,name,version,metadata)
    select bucket,object_path,'replacement','{}' from public.moderation_media_objects where id='${job}'`,
    false,
    'Source reappeared',
  );
  probe(
    `insert into report_evidence_private.assets select report_id,'front_photo',bucket,object_path,original,gap
    from report_evidence_private.assets where report_id='${report}'`,
    false,
    'Additional slot needs its own link',
  );
  probe(
    `insert into report_evidence_private.assets select report_id,'front_photo',bucket,object_path,original,gap
    from report_evidence_private.assets where report_id='${report}';
    insert into public.moderation_media_decisions select object_id,decision_id,'front_photo',original_url
    from public.moderation_media_decisions where decision_id='${decision}'`,
    true,
    'Shared bytes still verify every captured slot',
  );
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'doji_employee',
    'doji_staging_development',
  ]) {
    assert.equal(
      sql(
        `select has_function_privilege('${role}','public.report_media_revocation_complete_v1(uuid)','execute')`,
      ),
      'f',
    );
    assert.equal(
      sql(`select has_table_privilege('${role}','report_evidence_private.assets','select')`),
      'f',
    );
  }
  const command = {
    p_id: request,
    p_revision: 1,
    p_command_id: randomUUID(),
    p_input: {
      action: 'removed',
      note: 'Synthetic exact archive and revocation verified.',
      message: 'Synthetic removal is complete.',
      access_review: 'Synthetic member denial and exact private evidence verified.',
    },
  };
  const send = (args: Record<string, unknown>, actor = staff(1)) =>
    call(actor, 'admin_safety_removal_command_v1', args);
  // The existing command owns authorization, state, history and immutable replay.
  assert.equal(send(command, staff(3)).ok, false, 'Unprivileged developer persona');
  assert.equal(send(command, staff(2)).ok, false, 'Non-owner cannot close');
  assert.equal(
    send({ ...command, p_input: { ...command.p_input, access_review: '' } }).ok,
    false,
    'Access verification notes required',
  );
  sql(`update public.moderation_media_objects set phase='origin_removed' where id='${job}'`);
  assert.equal(send(command).ok, false, 'Command cannot close before revocation');
  sql(`update public.moderation_media_objects set phase='revoked' where id='${job}';
    update public.safety_removal_cases set state='needs_information' where id='${request}'`);
  assert.equal(send(command).ok, false, 'Waiting response still blocks closure');
  sql(`update public.safety_removal_cases set state='reviewing' where id='${request}'`);
  const result = send(command);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.deepEqual(send(command), result, 'Identical completion retry');
  assert.equal(
    send({ ...command, p_input: { ...command.p_input, note: 'Changed reason on same key.' } }).ok,
    false,
  );
  assert.equal(
    send({ ...command, p_command_id: randomUUID() }).ok,
    false,
    'New stale completion rejected',
  );
  assert.equal(
    sql(`select state from public.safety_removal_cases where id='${request}'`),
    'removed',
  );
  assert.equal(
    sql(
      `select count(*) from public.safety_removal_history where case_id='${request}' and action='removed'`,
    ),
    '1',
  );
  const retained = () =>
    sql(`select md5(jsonb_build_array(
    (select to_jsonb(c) from public.safety_removal_cases c where id='${request}'),
    (select jsonb_agg(to_jsonb(h)) from public.safety_removal_history h where case_id='${request}'),
    (select to_jsonb(m) from public.moderation_media_objects m where id='${job}'),
    (select to_jsonb(a) from storage.objects a where id='${archive}'))::text)`);
  const saved = retained();
  sql(source('supabase/overlays/report_evidence_completion_v1.rollback.sql'));
  assert.equal(
    sql(
      "select md5(pg_get_functiondef('public.report_media_revocation_complete_v1(uuid)'::regprocedure))",
    ),
    before,
  );
  assert.equal(sql(check), 'f');
  assert.equal(retained(), saved, 'Rollback retains completed case, audit and private evidence');
  console.log(
    'PASS: preserved-target completion, identity/slot/gap negatives, permissions, atomic history/retries and retaining rollback',
  );
}
