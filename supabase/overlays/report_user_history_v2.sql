-- Additive employee-only context read; v1 and member contracts remain unchanged.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
alter table report_history_private.settings add column context_enabled boolean not null default false;
create function public.admin_report_user_history_v2(p_report_id uuid,p_kind text default 'report',
 p_before_at timestamptz default null,p_before_id uuid default null,p_limit integer default 20)
returns jsonb language plpgsql security definer set search_path='' as $$
declare base jsonb; enriched jsonb;
begin
 if not exists(select 1 from report_history_private.settings where singleton and context_enabled) then
  raise exception using errcode='42501',message='Report context unavailable';end if;
 -- Reuse exact anchor authorization, restricted-source filtering, bounds and cursors.
 base:=public.admin_report_user_history_v1(p_report_id,p_kind,p_before_at,p_before_id,p_limit);
 select coalesce(jsonb_agg(entry.value||jsonb_build_object('context',jsonb_build_object(
  'actor',case when actor.id is null then null else jsonb_build_object(
    'id',actor.id,'name',coalesce(nullif(actor.display_name,''),actor.username,'Identity unavailable')) end,
  'statement',case p_kind when 'report' then r.notes when 'appeal' then a.statement else null end,
  'reason',case p_kind when 'decision' then d.rationale when 'appeal' then a.review_reason else null end,
  'decision_id',case p_kind when 'decision' then d.id when 'appeal' then a.decision_id else null end,
  'reviewer',case when reviewer.id is null then null else jsonb_build_object(
    'id',reviewer.id,'name',coalesce(nullif(reviewer.display_name,''),reviewer.username,'Identity unavailable')) end,
  'reviewed_at',case when p_kind='appeal' then a.reviewed_at else null end
 )) order by entry.ordinality),'[]') into enriched
 from jsonb_array_elements(base->'items') with ordinality entry(value,ordinality)
 left join public.reports r on p_kind='report' and r.id=(entry.value->>'id')::uuid
 left join public.moderation_decisions d on p_kind='decision' and d.id=(entry.value->>'id')::uuid
 left join public.moderation_appeals a on p_kind='appeal' and a.id=(entry.value->>'id')::uuid
 left join public.admin_actor_directory actor on actor.id=case p_kind
   when 'report' then r.reporter_id when 'decision' then d.decided_by else a.user_id end
 left join public.admin_actor_directory reviewer on p_kind='appeal' and reviewer.id=a.reviewed_by
 left join public.admin_report_triage t on t.report_id=(entry.value->>'report_id')::uuid
 where (public.admin_user_has_permission('legal.read') or coalesce(t.queue,'moderation')<>'restricted_safety');
 -- Fail closed if visibility or identity cardinality changed between the two reads.
 if jsonb_array_length(enriched)<>jsonb_array_length(base->'items') then
  raise exception using errcode='40001',message='Report context changed; reload the history';end if;
 return base||jsonb_build_object('contract_version',2,'items',enriched);
end$$;
revoke all on function public.admin_report_user_history_v2(uuid,text,timestamptz,uuid,integer)
 from public,anon,authenticated,service_role,doji_employee,doji_business,doji_employee_application,doji_staging_development;
grant execute on function public.admin_report_user_history_v2(uuid,text,timestamptz,uuid,integer) to doji_employee;
commit;
