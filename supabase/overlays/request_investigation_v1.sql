-- Independent, bounded Staging monitoring; never reads or mutates member records.
begin;
set local lock_timeout='250ms';
set local statement_timeout='8s';
create schema request_investigation_private;
revoke all on schema request_investigation_private from public,anon,authenticated,service_role;
create table request_investigation_private.settings(id boolean primary key default true check(id),enabled boolean not null default false);
insert into request_investigation_private.settings values(true,false);
create table request_investigation_private.latest(id boolean primary key default true check(id),attempted_at timestamptz not null,observation jsonb not null);
create table request_investigation_private.states(kind text not null,operation text not null,issue text not null,
 failed_at timestamptz not null,last_failed_at timestamptz not null,recovered_at timestamptz,evidence jsonb not null,
 recovery jsonb,primary key(kind,operation,issue));
alter table request_investigation_private.settings enable row level security;
alter table request_investigation_private.latest enable row level security;
alter table request_investigation_private.states enable row level security;
revoke all on all tables in schema request_investigation_private from public,anon,authenticated,service_role,doji_employee,doji_employee_application,doji_business;
create function public.record_request_investigation_v1(p_project_ref text,p_observation jsonb) returns boolean
language plpgsql security definer set search_path='' set lock_timeout='250ms' set statement_timeout='1s' as $$
declare at timestamptz; started timestamptz; ended timestamptz; row jsonb; clean jsonb; rows jsonb:='[]';
 metric text; stage jsonb; stages jsonb; selected_issue text; failed boolean; prior_keys text[]:='{}'; key text;
begin
 if p_project_ref is distinct from 'ohrcupagdoilkwhecict' or not exists(
  select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref=p_project_ref)
  or not exists(select 1 from request_investigation_private.settings where id and enabled) then return false;end if;
 if jsonb_typeof(p_observation) is distinct from 'object' or octet_length(p_observation::text)>32768
  or coalesce(p_observation->>'status','') not in ('ready','unavailable') then raise exception 'Invalid investigation';end if;
 at:=(p_observation->>'attempted_at')::timestamptz;
 if at is null or not isfinite(at) or at<clock_timestamp()-interval '3 minutes' or at>clock_timestamp()+interval '30 seconds'
  then raise exception 'Invalid observation time';end if;
 perform pg_advisory_xact_lock(682019,4);
 if exists(select 1 from request_investigation_private.latest where id and attempted_at>=at) then return false;end if;
 if p_observation->>'status'='ready' then
  started:=(p_observation->>'window_start')::timestamptz;ended:=(p_observation->>'window_end')::timestamptz;
  if ended is distinct from at-interval '1 minute' or started is distinct from ended-interval '5 minutes'
   or jsonb_typeof(p_observation->'rows') is distinct from 'array' or jsonb_array_length(p_observation->'rows')>48 then raise exception 'Invalid window';end if;
  for row in select value from jsonb_array_elements(p_observation->'rows') loop
   if jsonb_typeof(row) is distinct from 'object' or coalesce(row->>'kind','') not in ('reads','commands') then raise exception 'Invalid kind';end if;
   if row->>'kind'='reads' then
    if coalesce(row->>'operation','') not in ('feed','feed-locked','profile','engagement','poll','unknown') then raise exception 'Invalid operation';end if;
   elsif coalesce(row->>'operation','') not in ('block_user','buy_in_today','clear_notification_history','complete_doji_with_post',
    'create_own_profile','delete_comment','dismiss_notification','edit_comment','equip_shop_item',
    'mark_notification_center_opened','mark_notification_attention_seen','mark_moderation_notice_read','moderate_report',
    'purchase_shop_item','register_native_push_endpoint','register_native_push_endpoint_v2','register_native_push_endpoint_v3',
    'remove_friendship','reserve_doji_media_upload','request_friendship','respond_to_friendship','review_challenge_suggestion',
    'set_comment_like','set_poll_vote_like','set_post_comments_disabled','set_post_reaction','submit_challenge_suggestion',
    'submit_comment','submit_content_report','submit_policy_report','submit_moderation_appeal','submit_poll_vote',
    'sync_notification_center_state','toggle_comment_like','toggle_poll_vote_like','toggle_post_reaction','unblock_user',
    'unregister_push_installation','update_own_profile') then raise exception 'Invalid operation';end if;
   key:=row->>'kind'||':'||(row->>'operation');
   if key=any(prior_keys) then raise exception 'Duplicate operation';end if;prior_keys:=array_append(prior_keys,key);
   clean:=jsonb_build_object('kind',row->>'kind','operation',row->>'operation');
   foreach metric in array array['count','successes','errors','rejected','throttled','unknown','relay_delays','total_ms','max_ms'] loop
    if jsonb_typeof(row->metric) is distinct from 'number' or coalesce(row->>metric,'') !~ '^[0-9]{1,13}$'
     or (row->>metric)::bigint>(case when metric='total_ms' then 1000000000000 when metric='max_ms' then 3600000 else 100000000 end)
      then raise exception 'Invalid metric';end if;
    clean:=clean||jsonb_build_object(metric,(row->>metric)::bigint);
   end loop;
   if (row->>'count')::bigint<1 or (row->>'successes')::bigint+(row->>'errors')::bigint+(row->>'rejected')::bigint+
    (row->>'throttled')::bigint+(row->>'unknown')::bigint<>(row->>'count')::bigint
    or (row->>'relay_delays')::bigint>(row->>'successes')::bigint
    or (row->>'max_ms')::bigint>(row->>'total_ms')::bigint+1
    or (row->>'total_ms')::bigint>(row->>'count')::bigint*(row->>'max_ms')::bigint+1 then raise exception 'Invalid totals';end if;
   foreach metric in array array['backend_max_ms','wake_max_ms'] loop
    if jsonb_typeof(row->metric)='null' then clean:=clean||jsonb_build_object(metric,null);
    elsif jsonb_typeof(row->metric)='number' and coalesce(row->>metric,'') ~ '^[0-9]{1,7}$'
     and (row->>metric)::bigint<=(row->>'max_ms')::bigint+1 and row->>'kind'='commands' then
      clean:=clean||jsonb_build_object(metric,(row->>metric)::bigint);
    else raise exception 'Invalid phase duration';end if;
   end loop;
   if row->>'kind'='reads' and (row->>'relay_delays')::bigint<>0 then raise exception 'Invalid read wake';end if;
   if jsonb_typeof(row->'stages') is distinct from 'array' or jsonb_array_length(row->'stages')>10 then raise exception 'Invalid stages';end if;
   stages:='[]';
   for stage in select value from jsonb_array_elements(row->'stages') loop
    if coalesce(stage->>'stage','') not in ('route','authentication','cache_lookup','cache_body','origin_fetch','origin_body',
     'cache_write','backend_request','backend_response','unknown') or jsonb_typeof(stage->'count') is distinct from 'number'
     or coalesce(stage->>'count','') !~ '^[0-9]{1,9}$' or (stage->>'count')::bigint<1
     or (stage->>'count')::bigint>(row->>'errors')::bigint+(row->>'throttled')::bigint
     or exists(select 1 from jsonb_array_elements(stages) s where s->>'stage'=stage->>'stage') then raise exception 'Invalid stage';end if;
    stages:=stages||jsonb_build_array(jsonb_build_object('stage',stage->>'stage','count',(stage->>'count')::integer));
   end loop;
   if coalesce((select sum((s->>'count')::bigint) from jsonb_array_elements(stages) s),0)<>
    (row->>'errors')::bigint+(row->>'throttled')::bigint then raise exception 'Incomplete stages';end if;
   clean:=clean||jsonb_build_object('stages',stages);rows:=rows||jsonb_build_array(clean);
  end loop;
  clean:=jsonb_build_object('status','ready','attempted_at',at,'window_start',started,'window_end',ended,'rows',rows);
  update request_investigation_private.states set recovered_at=coalesce(recovered_at,at),recovery=null where kind='collector' and at>last_failed_at;
  for row in select value from jsonb_array_elements(rows) loop
   foreach selected_issue in array array['failure','slow','relay'] loop
    if selected_issue='relay' and row->>'kind'<>'commands' then continue;end if;
    failed:=case selected_issue when 'failure' then (row->>'errors')::bigint+(row->>'throttled')::bigint>0
      when 'slow' then (row->>'max_ms')::bigint>=1500 else (row->>'relay_delays')::bigint>0 end;
    if failed then
     insert into request_investigation_private.states as s values(row->>'kind',row->>'operation',selected_issue,ended,ended,null,row,null)
     on conflict(kind,operation,issue) do update set failed_at=case when s.recovered_at is not null then excluded.failed_at else s.failed_at end,
      last_failed_at=greatest(s.last_failed_at,excluded.last_failed_at),recovered_at=null,evidence=excluded.evidence,recovery=null;
    elsif (row->>'successes')::bigint>0 and (row->>'unknown')::bigint=0 and (row->>'errors')::bigint+(row->>'throttled')::bigint=0 then
     update request_investigation_private.states set recovered_at=coalesce(recovered_at,ended),recovery=case when recovered_at is null then row else recovery end
      where kind=row->>'kind' and operation=row->>'operation' and issue=selected_issue and ended>last_failed_at;
    end if;
   end loop;
  end loop;
 else
  if coalesce(p_observation->>'failure','') not in ('configuration','network','timeout','invalid_response','access_denied','rate_limited','provider_error') then raise exception 'Invalid collector failure';end if;
  clean:=jsonb_build_object('status','unavailable','attempted_at',at,'failure',p_observation->>'failure');
  insert into request_investigation_private.states as s values('collector','collector','collection',at,at,null,clean,null)
  on conflict(kind,operation,issue) do update set failed_at=case when s.recovered_at is not null then excluded.failed_at else s.failed_at end,
   last_failed_at=greatest(s.last_failed_at,excluded.last_failed_at),recovered_at=null,evidence=excluded.evidence,recovery=null;
 end if;
 insert into request_investigation_private.latest values(true,at,clean) on conflict(id) do update set attempted_at=excluded.attempted_at,observation=excluded.observation;
 return true;
end$$;
revoke all on function public.record_request_investigation_v1(text,jsonb) from public,anon,authenticated,doji_employee,doji_employee_application,doji_business;
grant execute on function public.record_request_investigation_v1(text,jsonb) to service_role;
create function request_investigation_private.enrich_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare reading jsonb; history jsonb; total integer;
begin
 if not exists(select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref='ohrcupagdoilkwhecict') then return new;end if;
 if not exists(select 1 from request_investigation_private.settings where id and enabled) then reading:=jsonb_build_object('status','disabled');
 else
  select observation into reading from request_investigation_private.latest where id;
  select count(*) into total from request_investigation_private.states;
  select coalesce(jsonb_agg(to_jsonb(s)),'[]') into history from (select * from request_investigation_private.states
   order by (recovered_at is null) desc,last_failed_at desc,kind,operation,issue limit 25) s;
  reading:=coalesce(reading,jsonb_build_object('status','unavailable'))||jsonb_build_object('history',history,'history_limited',total>25);
 end if;
 new.workflows:=new.workflows||jsonb_build_object('request_investigation',reading);return new;
exception when others then
 new.workflows:=new.workflows||jsonb_build_object('request_investigation',jsonb_build_object('status','unavailable'));return new;
end$$;
revoke all on function request_investigation_private.enrich_v1() from public,anon,authenticated,service_role,doji_employee,doji_employee_application,doji_business;
create trigger zzzz_request_investigation_enrich before insert on employee_health_snapshot_private.snapshot for each row execute function request_investigation_private.enrich_v1();
commit;
