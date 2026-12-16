-- Additive candidate. Enable only after isolated and Staging qualification.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema safety_conversation_private;
revoke all on schema safety_conversation_private from public,anon,authenticated,service_role,doji_employee;
create table safety_conversation_private.settings (
 singleton boolean primary key check(singleton), enabled boolean not null default false
);
insert into safety_conversation_private.settings values(true,false);
create table safety_conversation_private.replies (
 case_id uuid not null references public.safety_removal_cases(id),
 request_id uuid not null unique references public.safety_removal_history(id),
 command_id uuid not null, body text not null check(length(body) between 1 and 3000),
 created_at timestamptz not null default clock_timestamp(), result jsonb not null,
 primary key(case_id,command_id)
);
create index safety_reply_case_time_idx on safety_conversation_private.replies(case_id,created_at desc,request_id desc);
create index safety_information_request_idx on public.safety_removal_history(case_id,occurred_at desc,id desc)
 where action='needs_information';
alter table safety_conversation_private.settings enable row level security;
alter table safety_conversation_private.replies enable row level security;
revoke all on all tables in schema safety_conversation_private from public,anon,authenticated,service_role,doji_employee;

create function safety_conversation_private.require_enabled() returns void
language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from safety_conversation_private.settings where singleton and enabled) then
  raise exception using errcode='55000',message='Request replies unavailable'; end if;
end$$;

-- Public projection deliberately excludes staff identity, notes, allegations,
-- contact details, target identity and private evidence.
create function public.get_safety_removal_conversation_v1(p_id uuid,p_token_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.safety_removal_cases%rowtype; messages jsonb; request_id uuid;
begin
 if auth.role() is distinct from 'service_role' then raise exception using errcode='42501',message='Service access required'; end if;
 perform safety_conversation_private.require_enabled();
 select * into c from public.safety_removal_cases where id=p_id and token_hash=p_token_hash;
 if not found then raise exception using errcode='P0002',message='Receipt not found'; end if;
 select id into request_id from public.safety_removal_history where case_id=p_id and action='needs_information'
 order by occurred_at desc,id desc limit 1;
 if c.state<>'needs_information' or c.closed_at is not null then request_id:=null; end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.at,x.id),'[]') into messages from (
  select * from (
   (select h.id::text id,h.occurred_at at,'reviewer'::text sender,h.public_message body
   from public.safety_removal_history h where h.case_id=p_id and nullif(h.public_message,'') is not null
   order by h.occurred_at desc,h.id desc limit 30)
   union all
   (select 'reply:'||r.request_id,r.created_at,'requester',r.body from safety_conversation_private.replies r where r.case_id=p_id
   order by r.created_at desc,r.request_id desc limit 30)
  ) m order by at desc,id desc limit 30
 ) x;
 return public.safety_removal_public_result_v1(p_id)||jsonb_build_object('request_id',request_id,'messages',messages);
end$$;

create function public.reply_safety_removal_v1(p_id uuid,p_token_hash text,p_request_id uuid,p_command_id uuid,p_body text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.safety_removal_cases%rowtype; prior safety_conversation_private.replies%rowtype;
 latest uuid; result jsonb; n integer; stamp timestamptz:=clock_timestamp();
begin
 if auth.role() is distinct from 'service_role' then raise exception using errcode='42501',message='Service access required'; end if;
 perform safety_conversation_private.require_enabled();
 if p_id is null or p_request_id is null or p_command_id is null or p_token_hash is null
  or p_token_hash !~ '^[a-f0-9]{64}$' or p_body is null or length(btrim(p_body)) not between 1 and 3000 then
  raise exception using errcode='22023',message='Invalid reply'; end if;
 -- Serialize with the existing staff commands; one reply belongs to one question.
 select * into c from public.safety_removal_cases where id=p_id and token_hash=p_token_hash for update;
 if not found then raise exception using errcode='P0002',message='Receipt not found'; end if;
 select * into prior from safety_conversation_private.replies where case_id=p_id and command_id=p_command_id;
 if found then
  if prior.request_id<>p_request_id or prior.body<>p_body then raise exception using errcode='22023',message='Reply key already used'; end if;
  return prior.result;
 end if;
 select id into latest from public.safety_removal_history where case_id=p_id and action='needs_information'
 order by occurred_at desc,id desc limit 1;
 if c.state<>'needs_information' or c.closed_at is not null or c.assigned_to is null
  or latest is distinct from p_request_id or exists(select 1 from safety_conversation_private.replies where request_id=p_request_id) then
  raise exception using errcode='40001',message='Request changed; check its status'; end if;
 insert into public.safety_removal_budget(name,window_at,used) values('requester_replies',date_trunc('hour',stamp),1)
 on conflict(name) do update set window_at=excluded.window_at,
 used=case when safety_removal_budget.window_at=excluded.window_at then safety_removal_budget.used+1 else 1 end returning used into n;
 if n>100 then raise exception using errcode='P0001',message='Reply service busy'; end if;
 update public.safety_removal_cases set state='reviewing',revision=revision+1,updated_at=stamp,
 public_message='Your response was received and is awaiting review.' where id=p_id;
 insert into public.safety_removal_history(case_id,occurred_at,action)
 values(p_id,stamp,'requester_replied');
 result:=jsonb_build_object('id',p_id,'request_id',p_request_id,'command_id',p_command_id,'received_at',stamp,'outcome','saved');
 insert into safety_conversation_private.replies(case_id,request_id,command_id,body,created_at,result)
 values(p_id,p_request_id,p_command_id,p_body,stamp,result);
 perform public.enqueue_domain_event('moderation:global','moderation.safety.updated',p_id,
 jsonb_build_object('caseId',p_id),'safety-update:'||p_id::text||':'||(c.revision+1)::text);
 return result;
end$$;

create function public.get_admin_safety_conversation_v1(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb; replies jsonb; history jsonb;
begin
 perform safety_conversation_private.require_enabled();
 item:=public.get_admin_safety_removal_v1(p_id);
 -- Retain the optional readable-ID projection after the authorized base read.
 if to_regprocedure('portal_reference_private.project(text,jsonb,jsonb)') is not null then
  item:=portal_reference_private.project('get_admin_safety_removal_v1',jsonb_build_object('p_id',p_id),item);
 end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.at,x.id),'[]') into replies from (
  select r.request_id id,r.body,r.created_at at,h.public_message question,h.occurred_at requested_at,
   coalesce(nullif(e.display_name,''),'Former employee') requested_by
  from safety_conversation_private.replies r join public.safety_removal_history h on h.id=r.request_id
  left join public.admin_employees e on e.id=h.actor_id
  where r.case_id=p_id order by r.created_at desc,r.request_id desc limit 30
 ) x;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.occurred_at desc,x.id desc),'[]') into history from (
  select h.id,h.occurred_at,h.action,h.internal_note,h.public_message,
   case when h.action='requester_replied' then 'Requester'
    when h.actor_id is null then 'System' else coalesce(nullif(e.display_name,''),'Former employee') end actor_name
  from public.safety_removal_history h left join public.admin_employees e on e.id=h.actor_id
  where h.case_id=p_id order by h.occurred_at desc,h.id desc limit 30
 ) x;
 return item||jsonb_build_object('replies',replies,'replies_enabled',true,'history',history);
end$$;

revoke all on function safety_conversation_private.require_enabled(),
 public.get_safety_removal_conversation_v1(uuid,text),public.reply_safety_removal_v1(uuid,text,uuid,uuid,text),
 public.get_admin_safety_conversation_v1(uuid) from public,anon,authenticated,service_role,doji_employee;
grant execute on function public.get_safety_removal_conversation_v1(uuid,text),public.reply_safety_removal_v1(uuid,text,uuid,uuid,text) to service_role;
grant execute on function public.get_admin_safety_conversation_v1(uuid) to doji_employee;
commit;
