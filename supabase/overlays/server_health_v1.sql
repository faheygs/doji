-- Staging monitoring only. No auth, member RPC, role, scheduling or reward changes.
begin;
set local lock_timeout='250ms';
set local statement_timeout='8s';
create schema server_health_private;
revoke all on schema server_health_private from public,anon,authenticated,service_role;
create table server_health_private.settings(id boolean primary key default true check(id),enabled boolean not null default false);
insert into server_health_private.settings values(true,false);
create table server_health_private.latest(id boolean primary key default true check(id),attempted_at timestamptz not null,observation jsonb not null);
create table server_health_private.states(
 lane text primary key check(lane in ('requests','sign_in','session_refresh','session_read','other_auth')),
 failed_at timestamptz not null,last_failed_at timestamptz not null,recovered_at timestamptz,
 last_success_at timestamptz
);
alter table server_health_private.settings enable row level security;
alter table server_health_private.latest enable row level security;
alter table server_health_private.states enable row level security;
revoke all on all tables in schema server_health_private from public,anon,authenticated,service_role,doji_employee,doji_employee_application,doji_business;

create function public.record_server_health_v1(p_project_ref text,p_observation jsonb) returns boolean
language plpgsql security definer set search_path='' set lock_timeout='250ms' set statement_timeout='1s' as $$
declare at timestamptz; started timestamptz; ended timestamptz; row jsonb; clean jsonb; rows jsonb:='[]';
 selected_lane text; failure_at timestamptz; success_at timestamptz; unknowns integer;
begin
 if p_project_ref is distinct from 'ohrcupagdoilkwhecict' or not exists(
  select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref=p_project_ref)
  or not exists(select 1 from server_health_private.settings where id and enabled) then return false;end if;
 if jsonb_typeof(p_observation) is distinct from 'object' or octet_length(p_observation::text)>16384
  or p_observation->>'status' not in ('ready','unavailable') then raise exception 'Invalid server health';end if;
 at:=(p_observation->>'attempted_at')::timestamptz;
 if at is null or not isfinite(at) or at<clock_timestamp()-interval '3 minutes' or at>clock_timestamp()+interval '30 seconds'
  then raise exception 'Invalid server health time';end if;
 perform pg_advisory_xact_lock(682019,2);
 if exists(select 1 from server_health_private.latest where id and attempted_at>=at) then return false;end if;
 if p_observation->>'status'='ready' then
  started:=(p_observation->>'window_start')::timestamptz;ended:=(p_observation->>'window_end')::timestamptz;
  if started is null or ended is null or ended is distinct from at-interval '1 minute'
   or started is distinct from ended-interval '5 minutes'
   or jsonb_typeof(p_observation->'rows') is distinct from 'array' or jsonb_array_length(p_observation->'rows')>25
   then raise exception 'Invalid server health window';end if;
  for row in select value from jsonb_array_elements(p_observation->'rows') loop
   if jsonb_typeof(row) is distinct from 'object' or row->>'lane' is null or row->>'outcome' is null
    or row->>'lane' not in ('requests','sign_in','session_refresh','session_read','other_auth')
    or row->>'outcome' not in ('success','rejected','throttled','failed','unknown')
    or coalesce(row->>'count','') !~ '^[1-9][0-9]{0,7}$' or (row->>'count')::bigint>10000000
    or (row->>'last_at')::timestamptz is null or (row->>'last_at')::timestamptz not between started and ended
    then raise exception 'Invalid server health aggregate';end if;
   rows:=rows||jsonb_build_array(jsonb_build_object('lane',row->>'lane','outcome',row->>'outcome',
    'count',(row->>'count')::integer,'last_at',(row->>'last_at')::timestamptz));
  end loop;
  if (select count(*) from jsonb_array_elements(rows))<>(select count(distinct (v->>'lane',v->>'outcome')) from jsonb_array_elements(rows) v)
   then raise exception 'Duplicate server health aggregate';end if;
  foreach selected_lane in array array['requests','sign_in','session_refresh','session_read','other_auth'] loop
   select max((v->>'last_at')::timestamptz) filter(where v->>'outcome' in ('failed','throttled')),
    max((v->>'last_at')::timestamptz) filter(where v->>'outcome'='success'),
    count(*) filter(where v->>'outcome'='unknown')
    into failure_at,success_at,unknowns from jsonb_array_elements(rows) v where v->>'lane'=selected_lane;
   if failure_at is not null then
    insert into server_health_private.states as s values(selected_lane,failure_at,failure_at,null,success_at)
    on conflict(lane) do update set failed_at=case when s.recovered_at is not null and excluded.last_failed_at>s.recovered_at then excluded.failed_at else s.failed_at end,
     last_failed_at=greatest(s.last_failed_at,excluded.last_failed_at),
     recovered_at=case when excluded.last_failed_at>coalesce(s.recovered_at,'-infinity') then null else s.recovered_at end,
     last_success_at=greatest(s.last_success_at,excluded.last_success_at);
   elsif success_at is not null and unknowns=0 then
    update server_health_private.states s set recovered_at=coalesce(s.recovered_at,success_at),last_success_at=success_at
     where s.lane=selected_lane and success_at>s.last_failed_at;
   end if;
  end loop;
  clean:=jsonb_build_object('status','ready','attempted_at',at,'window_start',started,'window_end',ended,'rows',rows);
 else
  if p_observation->>'failure' is null or p_observation->>'failure' not in ('configuration','network','timeout','invalid_response','access_denied','rate_limited','provider_error')
   or p_observation->>'phase' is null or p_observation->>'phase' not in ('configuration','headers','body')
   then raise exception 'Invalid collector failure';end if;
  clean:=jsonb_build_object('status','unavailable','attempted_at',at,'failure',p_observation->>'failure','phase',p_observation->>'phase');
 end if;
 insert into server_health_private.latest values(true,at,clean) on conflict(id) do update set attempted_at=excluded.attempted_at,observation=excluded.observation;
 return true;
end$$;
revoke all on function public.record_server_health_v1(text,jsonb) from public,anon,authenticated,doji_employee,doji_employee_application,doji_business;
grant execute on function public.record_server_health_v1(text,jsonb) to service_role;

create function server_health_private.enrich_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare reading jsonb; states jsonb;
begin
 if not exists(select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref='ohrcupagdoilkwhecict') then return new;end if;
 if not exists(select 1 from server_health_private.settings where id and enabled) then
  reading:=jsonb_build_object('status','disabled');
 else
  select observation into reading from server_health_private.latest where id;
  select coalesce(jsonb_agg(jsonb_build_object('lane',lane,'failed_at',failed_at,'last_failed_at',last_failed_at,
   'recovered_at',recovered_at,'last_success_at',last_success_at) order by lane),'[]') into states from server_health_private.states;
  reading:=coalesce(reading,jsonb_build_object('status','unavailable'))||jsonb_build_object('history',states);
 end if;
 new.workflows:=new.workflows||jsonb_build_object('server_health',reading);return new;
exception when others then
 new.workflows:=new.workflows||jsonb_build_object('server_health',jsonb_build_object('status','unavailable'));return new;
end$$;
revoke all on function server_health_private.enrich_v1() from public,anon,authenticated,service_role,doji_employee,doji_employee_application,doji_business;
create trigger zzzz_server_health_enrich before insert on employee_health_snapshot_private.snapshot
 for each row execute function server_health_private.enrich_v1();
commit;
