-- Additive employee reads. No member functions, source writes, triggers or polling.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema moderation_queue_private;
revoke all on schema moderation_queue_private from public,anon,authenticated,service_role,doji_employee;
create table moderation_queue_private.settings(singleton boolean primary key check(singleton),enabled boolean not null);
insert into moderation_queue_private.settings values(true,false);
alter table moderation_queue_private.settings enable row level security;
revoke all on all tables in schema moderation_queue_private from public,anon,authenticated,service_role,doji_employee;

create function moderation_queue_private.authorize(p_queue text) returns void
language plpgsql security definer set search_path='' as $$begin
 perform staff_workflow_private.extended_actor();
 if not exists(select 1 from moderation_queue_private.settings where singleton and enabled) then
  raise exception using errcode='55000',message='Moderation queue unavailable';end if;
 if p_queue is null or p_queue not in ('moderation','restricted_safety') then raise exception using errcode='22023',message='Invalid queue';end if;
 if not public.admin_user_has_permission('moderation.read') or
 (p_queue='restricted_safety' and not public.admin_user_has_permission('legal.read')) then
  raise exception using errcode='42501',message='Moderation queue access required';end if;
end$$;

-- Only metadata needed for triage; no complaint, contact, evidence or member identity.
create function moderation_queue_private.rows(p_kind text,p_queue text)
returns table(kind text,id uuid,at timestamptz,assigned_to uuid,subject text,status text,closed boolean,due_at timestamptz,priority text)
language sql stable security definer set search_path='' as $$
 select 'report',r.id,r.created_at,t.assigned_to,
  coalesce(x.detail_label,'Content concern')||' · '||replace(r.target_kind::text,'_',' '),
  case when r.status<>'pending' then 'completed'
   when exists(select 1 from report_conversation_private.requests q where q.report_id=r.id and q.responded_at is null) then 'information_needed'
   when t.assigned_to is not null then 'in_progress' else 'pending' end,
  r.status<>'pending',case when r.status='pending' then r.created_at+interval '24 hours' end,coalesce(t.priority,'normal')
 from public.reports r left join public.admin_report_triage t on t.report_id=r.id
 left join public.safety_removal_taxonomy_v1() x on x.reason=r.reason and x.detail=r.reason_detail
 where p_kind='report' and coalesce(t.queue,'moderation')=p_queue
 union all
 select 'appeal',a.id,a.submitted_at,o.assigned_to,
  coalesce(x.detail_label,'Content decision')||' · Appeal',
  case when a.status<>'pending' then 'completed' when o.assigned_to is not null then 'in_progress' else 'pending' end,
  a.status<>'pending',null,coalesce(t.priority,'normal')
 from public.moderation_appeals a join public.moderation_decisions d on d.id=a.decision_id
 join public.reports r on r.id=d.report_id left join public.admin_report_triage t on t.report_id=r.id
 left join staff_workflow_private.ownership o on o.kind='appeal' and o.case_id=a.id
 left join public.safety_removal_taxonomy_v1() x on x.reason=r.reason and x.detail=r.reason_detail
 where p_kind='appeal' and (case when staff_workflow_private.appeal_restricted(a.id) then 'restricted_safety' else 'moderation' end)=p_queue
 union all
 select 'external_intake',c.id,c.received_at,c.assigned_to,
  coalesce(x.detail_label,'Content removal')||' · Removal request',
  case when c.closed_at is not null then 'completed' when c.state='needs_information' then 'information_needed'
   when c.assigned_to is not null then 'in_progress' else 'pending' end,
  c.closed_at is not null,case when c.closed_at is null then c.deadline_at end,c.priority
 from public.safety_removal_cases c left join public.safety_removal_taxonomy_v1() x
 on x.reason=c.request->>'reason' and x.detail=c.request->>'detail'
 where p_kind='external_intake' and c.queue=p_queue
$$;

create function public.admin_moderation_queue_v2(p_query jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare k text:=p_query->>'kind'; q text:=p_query->>'queue'; state text:=p_query->>'state'; owner text:=p_query->>'owner';
 size integer; field text:=p_query->>'sort'; direction text:=p_query->>'direction'; expression text; cmp text;
 filter_field text:=p_query#>>'{filter,field}'; filter_op text:=p_query#>>'{filter,operator}'; filter_value text:=p_query#>>'{filter,value}';
 after_value text:=p_query#>>'{cursor,value}'; after_id uuid; result jsonb;
begin
 perform moderation_queue_private.authorize(q);
 if jsonb_typeof(p_query) is distinct from 'object' or pg_column_size(p_query)>4000
 or p_query-array['kind','queue','state','owner','size','sort','direction','filter','cursor']<>'{}'::jsonb
 or k is null or k not in ('report','appeal','external_intake')
 or state is null or state not in ('open','completed','pending','in_progress','information_needed')
 or owner is null or owner not in ('all','mine','unassigned')
 or jsonb_typeof(p_query->'size') is distinct from 'number'
 or field is null or field not in ('at','subject','reference','status','owner_name','priority')
 or direction is null or direction not in ('asc','desc') then raise exception using errcode='22023',message='Invalid moderation queue query';end if;
 size:=(p_query->>'size')::integer;
 if size not in (5,10,20) then raise exception using errcode='22023',message='Invalid page size';end if;
 if p_query->'filter' is distinct from 'null'::jsonb and p_query ? 'filter' then
  if jsonb_typeof(p_query->'filter') is distinct from 'object' or (p_query->'filter')-array['field','operator','value']<>'{}'::jsonb
   or filter_field is null or filter_field not in ('subject','reference','status','owner_name','priority')
   or filter_op is null or filter_op not in ('contains','equals','startsWith','endsWith','isEmpty','isNotEmpty','is','not')
   or jsonb_typeof(p_query#>'{filter,value}') is distinct from 'string' or length(filter_value)>120 then
   raise exception using errcode='22023',message='Unsupported column filter';end if;
 end if;
 if p_query->'cursor' is distinct from 'null'::jsonb and p_query ? 'cursor' then
  if jsonb_typeof(p_query->'cursor') is distinct from 'object' or (p_query->'cursor')-array['value','id']<>'{}'::jsonb
   or jsonb_typeof(p_query#>'{cursor,value}') is distinct from 'string' or length(after_value)>500
   or p_query#>>'{cursor,id}' is null then raise exception using errcode='22023',message='Invalid cursor';end if;
  after_id:=(p_query#>>'{cursor,id}')::uuid;
 end if;
 -- Whitelisted expressions only; every user value is a bound SQL parameter.
 expression:=case field when 'at' then $e$to_char(at at time zone 'UTC','YYYY-MM-DD HH24:MI:SS.US')$e$
  when 'priority' then $e$case priority when 'critical' then '4' when 'high' then '3' when 'normal' then '2' else '1' end$e$
  else format('lower(coalesce(%I,''''))',field) end;
 cmp:=case direction when 'asc' then '>' else '<' end;
 execute format($query$
  with rows as (
   select r.*,f.reference,case when r.assigned_to is null then 'Unassigned' else coalesce(nullif(e.display_name,''),'Former employee') end owner_name
   from moderation_queue_private.rows($1,$2) r left join public.admin_employees e on e.id=r.assigned_to
   left join portal_reference_private.records f on f.kind=r.kind and f.record_id=r.id
   where (case when $3='open' then not r.closed when $3='completed' then r.closed else r.status=$3 end)
   and ($4='all' or ($4='mine' and r.assigned_to=auth.uid()) or ($4='unassigned' and r.assigned_to is null))
  ), filtered as (
   select r.*,%s collate "C" sort_value from rows r where $6 is null or case $7
    when 'equals' then lower(coalesce(to_jsonb(r)->>$6,''))=lower($8)
    when 'is' then lower(coalesce(to_jsonb(r)->>$6,''))=lower($8)
    when 'not' then lower(coalesce(to_jsonb(r)->>$6,''))<>lower($8)
    when 'contains' then strpos(lower(coalesce(to_jsonb(r)->>$6,'')),lower($8))>0
    when 'startsWith' then starts_with(lower(coalesce(to_jsonb(r)->>$6,'')),lower($8))
    when 'endsWith' then right(lower(coalesce(to_jsonb(r)->>$6,'')),length($8))=lower($8)
    when 'isEmpty' then coalesce(to_jsonb(r)->>$6,'')=''
    when 'isNotEmpty' then coalesce(to_jsonb(r)->>$6,'')<>'' else false end
  ), bounded as (select * from filtered where $9 is null or (sort_value,id)%s($9 collate "C",$10)
   order by sort_value %s,id %s limit $5+1), page as (select * from bounded order by sort_value %s,id %s limit $5)
  select jsonb_build_object('scope','moderation_queue_v2','kind',$1,'queue',$2,
   'items',coalesce((select jsonb_agg(to_jsonb(p)-'sort_value' order by sort_value %s,id %s) from page p),'[]'),
   'next_cursor',case when (select count(*) from bounded)>$5 then
    (select jsonb_build_object('value',sort_value,'id',id) from page order by sort_value %s,id %s limit 1) end)
 $query$,expression,cmp,direction,direction,direction,direction,direction,direction,
 case direction when 'asc' then 'desc' else 'asc' end,case direction when 'asc' then 'desc' else 'asc' end)
 into result using k,q,state,owner,size,filter_field,filter_op,filter_value,after_value,after_id;
 return result;
end$$;

create function public.admin_moderation_overview_v2(p_queue text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; ideas boolean:=public.admin_user_has_permission('operations.read');
begin
 perform moderation_queue_private.authorize(p_queue);
 -- One read/snapshot, open work only. Gateway's three-second statement budget
 -- fails explicitly instead of falling back to an incomplete client-page summary.
 with open_work as materialized (
  select r.* from unnest(array['report','appeal','external_intake']) k
  cross join lateral moderation_queue_private.rows(k,p_queue) r where not r.closed
 ), counts as (select kind,count(*) total,count(*) filter(where assigned_to=auth.uid()) mine,
  count(*) filter(where assigned_to is null) unassigned from open_work group by kind),
 urgent as (select w.*,f.reference from open_work w left join portal_reference_private.records f on f.kind=w.kind and f.record_id=w.id
  where w.assigned_to is null and w.due_at<=now()+interval '2 hours' order by w.due_at,w.kind,w.id limit 5)
 select jsonb_build_object('scope','moderation_overview_v2','queue',p_queue,'as_of',now(),
  'counts',coalesce((select jsonb_object_agg(kind,jsonb_build_object('total',total,'mine',mine,'unassigned',unassigned)) from counts),'{}'),
  'ideas',case when ideas then (select jsonb_build_object('total',count(*),'mine',count(*) filter(where o.assigned_to=auth.uid()))
    from public.challenge_suggestions s left join staff_workflow_private.ownership o on o.kind='suggestion' and o.case_id=s.id where s.status='pending') end,
  'urgent_count',(select count(*) from open_work where assigned_to is null and due_at<=now()+interval '2 hours'),
  'urgent',coalesce((select jsonb_agg(to_jsonb(u) order by due_at,kind,id) from urgent u),'[]')) into result;
 return result;
end$$;
revoke all on all functions in schema moderation_queue_private from public,anon,authenticated,service_role,doji_employee;
revoke all on function public.admin_moderation_queue_v2(jsonb),public.admin_moderation_overview_v2(text) from public,anon,authenticated,service_role;
grant execute on function public.admin_moderation_queue_v2(jsonb),public.admin_moderation_overview_v2(text) to doji_employee;
commit;
