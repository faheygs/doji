-- Additive authorized all-status queue. References are stored, never synthesized.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create function public.get_admin_idea_queue_v1(p_kind text,p_limit integer default 25,
 p_before_at timestamptz default null,p_before_id uuid default null,p_filter text default 'all')
returns jsonb language plpgsql security definer set search_path='' as $$
declare page jsonb; items jsonb;
begin
 if p_kind is distinct from 'suggestions' then raise exception using errcode='22023',message='Submitted Doji required'; end if;
 page:=public.get_admin_editorial_page_v1(p_kind,p_limit,p_before_at,p_before_id,p_filter);
 perform staff_workflow_private.authorize('suggestion');
 select coalesce(jsonb_agg(x.item||jsonb_build_object('reference',r.reference) order by x.ordinality),'[]')
 into items from jsonb_array_elements(page->'items') with ordinality as x(item,ordinality)
 left join portal_reference_private.records r on r.kind='suggestion' and r.record_id=(x.item->>'id')::uuid
 and exists(select 1 from portal_reference_private.settings where singleton and enabled);
 return page||jsonb_build_object('items',items);
end$$;
revoke all on function public.get_admin_idea_queue_v1(text,integer,timestamptz,uuid,text)
 from public,anon,authenticated,service_role,doji_employee;
grant execute on function public.get_admin_idea_queue_v1(text,integer,timestamptz,uuid,text) to doji_employee;
insert into admin_development_private.routes(name,target,fields,types,defaults) values(
 'get_admin_idea_queue_v1','public.get_admin_idea_queue_v1(text,integer,timestamptz,uuid,text)'::regprocedure,
 array['p_kind','p_limit','p_before_at','p_before_id','p_filter'],
 array['text','integer','timestamptz','uuid','text'],
 '{"p_limit":25,"p_before_at":null,"p_before_id":null,"p_filter":"all"}');
commit;
