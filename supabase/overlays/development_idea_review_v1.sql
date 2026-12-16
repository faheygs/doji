-- Additive Dev read. Existing editorial and ownership commands remain authoritative.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create function public.get_admin_idea_review_v1(p_kind text,p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb; events jsonb; author jsonb;
begin
 if p_kind is distinct from 'suggestions' then raise exception using errcode='22023',message='Submitted Doji required'; end if;
 item:=public.get_admin_editorial_item_v1(p_kind,p_id);
 perform staff_workflow_private.authorize('suggestion');
 if to_regprocedure('portal_reference_private.project(text,jsonb,jsonb)') is not null then
  item:=portal_reference_private.project('get_admin_editorial_item_v1',jsonb_build_object('p_kind',p_kind),item);
 end if;
 select jsonb_build_object('username',p.username) into author from public.challenge_suggestions s
 left join public.profiles p on p.id=s.user_id where s.id=p_id;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.occurred_at desc,x.id desc),'[]') into events from (
  select * from (
   (select 'decision:'||a.id id,a.action,a.reason,a.occurred_at,a.actor_role,
    coalesce(nullif(e.display_name,''),'Former employee') actor_name,null::text owner_name
    from public.admin_audit_log a left join public.admin_employees e on e.id=a.actor_id
    where a.entity_type='suggestion' and a.entity_id=p_id::text
    order by a.occurred_at desc,a.id desc limit 20)
   union all
   (select 'assignment:'||h.revision,
    case when h.next_owner is null then 'assignment_cleared' when h.prior_owner is null then 'assigned' else 'reassigned' end,
    ''::text,h.occurred_at,null::text,
    coalesce(nullif(e.display_name,''),'Former employee'),
    case when h.next_owner is null then null else coalesce(nullif(o.display_name,''),'Former employee') end
    from staff_workflow_private.history h left join public.admin_employees e on e.id=h.actor_id
    left join public.admin_employees o on o.id=h.next_owner
    where h.kind='suggestion' and h.case_id=p_id order by h.revision desc limit 30)
  ) merged order by occurred_at desc,id desc limit 30
 ) x;
 return item||jsonb_build_object('review_activity',events,'author_username',author->>'username');
end$$;
revoke all on function public.get_admin_idea_review_v1(text,uuid) from public,anon,authenticated,service_role,doji_employee;
grant execute on function public.get_admin_idea_review_v1(text,uuid) to doji_employee;
insert into admin_development_private.routes(name,target,fields,types,defaults)
 values('get_admin_idea_review_v1','public.get_admin_idea_review_v1(text,uuid)'::regprocedure,
 array['p_kind','p_id'],array['text','uuid'],'{}');
commit;
