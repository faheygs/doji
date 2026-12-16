-- Additive authorized projections. Requires report_evidence_preservation_v1.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create function report_evidence_private.restricted_path(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from report_evidence_private.assets a
 join report_evidence_private.snapshots s on s.report_id=a.report_id
 left join public.admin_report_triage t on t.report_id=s.report_id
 where a.bucket='post-media' and a.object_path=p_path and
 (s.restricted or coalesce(t.queue,'moderation')<>'moderation'
  or exists(select 1 from public.moderation_decisions d
    join public.moderation_account_actions c on c.decision_id=d.id
    where d.report_id=s.report_id and c.action in ('temporary_restriction','permanent_ban'))));
$$;
create function report_evidence_private.exact_source(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from report_evidence_private.assets a
 join storage.objects o on o.bucket_id=a.bucket and o.name=a.object_path
 where a.bucket='post-media' and a.object_path=p_path
 and o.id::text=a.original->>'id' and o.version=a.original->>'version'
 and o.metadata->>'size'=a.original->>'size' and o.metadata->>'mimetype'=a.original->>'mime');
$$;
-- Preserve the original function OID, policies and grants. An additional private
-- lookup is never exposed as a bypass around employee/session authorization.
do $$declare original text; anchor text:='and exists ('; replacement text; begin
 original:=pg_get_functiondef('public.employee_can_read_report_evidence_v1(text)'::regprocedure);
 if md5(original)<>'5dc767ca0b61461a95a78d55217bfc4c' then raise exception 'Evidence read baseline changed';end if;
 insert into report_evidence_private.rollback_definitions(signature,definition)
  values('public.employee_can_read_report_evidence_v1(text)',original);
 replacement:=replace(original,anchor,
  'and (not report_evidence_private.restricted_path(p_object_path) or public.admin_user_has_permission(''legal.read''))
   and (report_evidence_private.exact_source(p_object_path) or exists (');
 replacement:=replace(replacement,'    );','    ));');
 execute replacement;
 update report_evidence_private.rollback_definitions set installed_md5=md5(pg_get_functiondef(signature::regprocedure))
  where signature='public.employee_can_read_report_evidence_v1(text)';
end$$;

do $$declare original text; anchor text:='-- Exact verified archive identity'; begin
 original:=pg_get_functiondef('public.employee_can_read_preserved_media_v1(text)'::regprocedure);
 if length(original)-length(replace(original,anchor,''))<>length(anchor) then
  raise exception 'Archive authorization baseline changed';end if;
 insert into report_evidence_private.rollback_definitions(signature,definition)
  values('public.employee_can_read_preserved_media_v1(text)',original);
 execute replace(original,anchor,
  'if item.bucket=''post-media'' and report_evidence_private.restricted_path(item.object_path)
   and not public.admin_user_has_permission(''legal.read'') then return false;end if;
  '||anchor);
 update report_evidence_private.rollback_definitions set installed_md5=md5(pg_get_functiondef(signature::regprocedure))
  where signature='public.employee_can_read_preserved_media_v1(text)';
end$$;

create function report_evidence_private.present(p_case jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare snapshot report_evidence_private.snapshots%rowtype; items jsonb; original_available boolean;
begin
 if not exists(select 1 from report_evidence_private.settings where singleton and presentation_enabled)
  then return p_case;end if;
 -- Appeal projection can already contain a projected report. Do not relabel
 -- its retained evidence as proof that the deleted original still exists.
 if p_case#>>'{media_manifest,source}'='report_intake' then return p_case;end if;
 select * into snapshot from report_evidence_private.snapshots where report_id=(p_case->>'id')::uuid;
 if not found then return p_case;end if;
 if snapshot.restricted and not public.admin_user_has_permission('legal.read') then
  raise exception 'Restricted evidence authorization required' using errcode='42501';end if;
 original_available:=coalesce((p_case#>>'{evidence,exists}')::boolean,false);
 -- The audited parent read already authorizes this exact case. Restriction on
 -- any association of the same bytes must still win when signing each asset.
 select coalesce(jsonb_agg(jsonb_build_object('slot',a.slot,
  'kind',case when a.slot='video' then 'video' else 'image' end,
  'bucket',case when resolved.source_ok then 'post-media' else 'moderation-evidence' end,
  'path',case when resolved.source_ok then a.object_path when resolved.archive_ok then m.id::text||'/original' end,
  'availability',case when resolved.source_ok or resolved.archive_ok then 'available'
    when a.gap='invalid_reference' then 'invalid_reference'
    when report_evidence_private.restricted_path(a.object_path) and not public.admin_user_has_permission('legal.read')
      then 'staff_storage_not_authorized' else 'object_missing' end) order by a.slot),'[]') into items
 from report_evidence_private.assets a
 left join public.moderation_media_objects m on m.bucket=a.bucket and m.object_path=a.object_path and m.original=a.original
 cross join lateral (select
  a.original is not null and report_evidence_private.exact_source(a.object_path)
   and public.employee_can_read_report_evidence_v1(a.object_path) as source_ok,
  m.archive_proof is not null and public.employee_can_read_preserved_media_v1(m.id::text||'/original')
   and (not report_evidence_private.restricted_path(a.object_path) or public.admin_user_has_permission('legal.read')) as archive_ok
 ) resolved
 where a.report_id=snapshot.report_id;
 return p_case||jsonb_build_object('evidence',snapshot.evidence,
  'case_context',coalesce(p_case->'case_context','{}')||snapshot.context,
  'media_manifest',jsonb_build_object('source','report_intake','historical_snapshot',true,
   'captured_at',snapshot.captured_at,'original_available',original_available,
   'content_available',true,'items',items));
end$$;

-- Wrap only the final result of the existing audited reader. The appeal reader
-- already calls it, so employee and Dev routes share the same retained evidence.
-- Preserve its OID, session guards, audit and exact-case authorization unchanged.
do $$declare original text; replacement text; opening text:='return base || jsonb_build_object(';
 closing text:='''content_available'',coalesce((base#>>''{evidence,exists}'')::boolean,false)));';begin
 original:=pg_get_functiondef('public.get_admin_report_case_v3(uuid)'::regprocedure);
 if md5(original)<>'a98b451a001452604d91c0cd87ce21dc'
  or length(original)-length(replace(original,opening,''))<>length(opening)
  or length(original)-length(replace(original,closing,''))<>length(closing) then
  raise exception 'Authorized report reader baseline changed';end if;
 insert into report_evidence_private.rollback_definitions(signature,definition)
  values('public.get_admin_report_case_v3(uuid)',original);
 replacement:=replace(original,opening,'return report_evidence_private.present(base || jsonb_build_object(');
 replacement:=replace(replacement,closing,replace(closing,');','));'));
 execute replacement;
 update report_evidence_private.rollback_definitions set installed_md5=md5(pg_get_functiondef(signature::regprocedure))
  where signature='public.get_admin_report_case_v3(uuid)';
end$$;
revoke all on all functions in schema report_evidence_private from public,anon,authenticated,service_role,doji_employee;
commit;
