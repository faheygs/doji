-- Additive Staging-only monitoring; existing member contracts remain unchanged.
begin;
set local lock_timeout='250ms';
set local statement_timeout='8s';
create schema gateway_health_private;
revoke all on schema gateway_health_private from public,anon,authenticated,service_role;
create table gateway_health_private.settings(id boolean primary key default true check(id),enabled boolean not null default false);
insert into gateway_health_private.settings values(true,false);
create table gateway_health_private.latest(id boolean primary key default true check(id),attempted_at timestamptz not null,observation jsonb not null);
create table gateway_health_private.states(lane text primary key check(lane in ('gateway','reads','collector')),
 failed_at timestamptz not null,last_failed_at timestamptz not null,recovered_at timestamptz);
alter table gateway_health_private.settings enable row level security;
alter table gateway_health_private.latest enable row level security;
alter table gateway_health_private.states enable row level security;
revoke all on all tables in schema gateway_health_private from public,anon,authenticated,service_role,doji_employee,doji_employee_application,doji_business;
create function public.record_gateway_health_v1(p_project_ref text,p_observation jsonb) returns boolean
language plpgsql security definer set search_path='' set lock_timeout='250ms' set statement_timeout='1s' as $$
declare at timestamptz; started timestamptz; ended timestamptz; row jsonb; clean jsonb; rows jsonb:='[]';
 selected_lane text; metric text; failed boolean; stamp timestamptz;
begin
 if p_project_ref is distinct from 'ohrcupagdoilkwhecict' or not exists(
  select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref=p_project_ref)
  or not exists(select 1 from gateway_health_private.settings where id and enabled) then return false;end if;
 if jsonb_typeof(p_observation) is distinct from 'object' or octet_length(p_observation::text)>8192
  or coalesce(p_observation->>'status','') not in ('ready','unavailable') then raise exception 'Invalid gateway health';end if;
 at:=(p_observation->>'attempted_at')::timestamptz;
 if at is null or not isfinite(at) or at<clock_timestamp()-interval '3 minutes' or at>clock_timestamp()+interval '30 seconds'
  then raise exception 'Invalid observation time';end if;
 perform pg_advisory_xact_lock(682019,3);
 if exists(select 1 from gateway_health_private.latest where id and attempted_at>=at) then return false;end if;
 if p_observation->>'status'='ready' then
  started:=(p_observation->>'window_start')::timestamptz;ended:=(p_observation->>'window_end')::timestamptz;
  if ended is distinct from at-interval '1 minute' or started is distinct from ended-interval '5 minutes'
   or jsonb_typeof(p_observation->'rows') is distinct from 'array' or jsonb_array_length(p_observation->'rows')<>2
   then raise exception 'Invalid window';end if;
  for row in select value from jsonb_array_elements(p_observation->'rows') loop
   if jsonb_typeof(row) is distinct from 'object' or coalesce(row->>'lane','') not in ('gateway','reads') then raise exception 'Invalid lane';end if;
   clean:=jsonb_build_object('lane',row->>'lane');
   foreach metric in array array['count','errors','rejected','throttled','unknown','hits','misses'] loop
    if jsonb_typeof(row->metric) is distinct from 'number' or coalesce(row->>metric,'') !~ '^[0-9]{1,9}$'
     or (row->>metric)::bigint>100000000 then raise exception 'Invalid count';end if;
    clean:=clean||jsonb_build_object(metric,(row->>metric)::integer);
   end loop;
   if (row->>'errors')::bigint+(row->>'rejected')::bigint+(row->>'throttled')::bigint+(row->>'unknown')::bigint>(row->>'count')::bigint
    or (row->>'hits')::bigint+(row->>'misses')::bigint>(row->>'count')::bigint then raise exception 'Invalid totals';end if;
   foreach metric in array array['average_ms','max_ms'] loop
    if (row->>'count')::integer=0 then
     if jsonb_typeof(row->metric) is distinct from 'null' then raise exception 'Empty timing';end if;
     clean:=clean||jsonb_build_object(metric,null);
    else
     if jsonb_typeof(row->metric) is distinct from 'number' or coalesce(row->>metric,'') !~ '^[0-9]{1,7}$'
      or (row->>metric)::integer>3600000 then raise exception 'Invalid duration';end if;
     clean:=clean||jsonb_build_object(metric,(row->>metric)::integer);
    end if;
   end loop;
   if (row->>'average_ms')::integer>(row->>'max_ms')::integer then raise exception 'Invalid duration order';end if;
   rows:=rows||jsonb_build_array(clean);
  end loop;
  if (select count(distinct v->>'lane') from jsonb_array_elements(rows) v)<>2 then raise exception 'Duplicate lane';end if;
  clean:=jsonb_build_object('status','ready','attempted_at',at,'window_start',started,'window_end',ended,'rows',rows);
 else
  if coalesce(p_observation->>'failure','') not in ('configuration','network','timeout','invalid_response','access_denied','rate_limited','provider_error') then raise exception 'Invalid collector failure';end if;
  clean:=jsonb_build_object('status','unavailable','attempted_at',at,'failure',p_observation->>'failure');
 end if;
 foreach selected_lane in array array['gateway','reads','collector'] loop
  if selected_lane='collector' then failed:=p_observation->>'status'='unavailable';stamp:=at;
  else
   if p_observation->>'status'<>'ready' then continue;end if;
   select v into row from jsonb_array_elements(rows) v where v->>'lane'=selected_lane;
   if (row->>'count')::integer=0 then continue;end if;
   failed:=(row->>'errors')::integer+(row->>'throttled')::integer>0;stamp:=ended;
   if not failed and (row->>'unknown')::integer>0 then continue;end if;
  end if;
  if failed then
   insert into gateway_health_private.states as s values(selected_lane,stamp,stamp,null)
   on conflict(lane) do update set failed_at=case when s.recovered_at is not null then excluded.failed_at else s.failed_at end,
    last_failed_at=greatest(s.last_failed_at,excluded.last_failed_at),recovered_at=null;
  elsif selected_lane='collector' or (row->>'count')::integer>(row->>'rejected')::integer then
   update gateway_health_private.states set recovered_at=coalesce(recovered_at,stamp)
    where lane=selected_lane and stamp>last_failed_at;
  end if;
 end loop;
 insert into gateway_health_private.latest values(true,at,clean) on conflict(id) do update set attempted_at=excluded.attempted_at,observation=excluded.observation;
 return true;
end$$;
revoke all on function public.record_gateway_health_v1(text,jsonb) from public,anon,authenticated,doji_employee,doji_employee_application,doji_business;
grant execute on function public.record_gateway_health_v1(text,jsonb) to service_role;
create function gateway_health_private.enrich_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare reading jsonb; history jsonb;
begin
 if not exists(select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref='ohrcupagdoilkwhecict') then return new;end if;
 if not exists(select 1 from gateway_health_private.settings where id and enabled) then reading:=jsonb_build_object('status','disabled');
 else
  select observation into reading from gateway_health_private.latest where id;
  select coalesce(jsonb_agg(to_jsonb(s) order by lane),'[]') into history from gateway_health_private.states s;
  reading:=coalesce(reading,jsonb_build_object('status','unavailable'))||jsonb_build_object('history',history);
 end if;
 new.workflows:=new.workflows||jsonb_build_object('gateway_health',reading);return new;
exception when others then
 new.workflows:=new.workflows||jsonb_build_object('gateway_health',jsonb_build_object('status','unavailable'));return new;
end$$;
revoke all on function gateway_health_private.enrich_v1() from public,anon,authenticated,service_role,doji_employee,doji_employee_application,doji_business;
create trigger zzzz_gateway_health_enrich before insert on employee_health_snapshot_private.snapshot for each row execute function gateway_health_private.enrich_v1();
commit;
