-- Additive monitoring only. Requires doji_readiness_v1 and employee_health_snapshot_v1.
-- Collection joins the existing cache write, never a member command or browser read.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create schema platform_progress_private;
revoke all on schema platform_progress_private from public,anon,authenticated,service_role;
create table platform_progress_private.settings(
 id boolean primary key default true check(id), enabled boolean not null default false
);
insert into platform_progress_private.settings(id) values(true);
alter table platform_progress_private.settings enable row level security;
revoke all on table platform_progress_private.settings from public,anon,authenticated,service_role;

-- Oldest-first probes stop after 101 rows. These indexes avoid queue-wide sorts.
create index platform_progress_media_age_idx on public.media_objects_pending_delete(created_at,id);
create index platform_progress_account_age_idx on public.account_deletion_cleanup(requested_at,user_id);
create index platform_progress_event_time_idx on public.daily_events(fires_at,id);
create index platform_progress_next_event_idx on public.daily_events(fires_at,id) where closed_at is null;

create function platform_progress_private.readiness_v1() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare observed timestamptz:=statement_timestamp(); current_id uuid; next_id uuid;
 current_read jsonb; next_read jsonb;
begin
 if not coalesce((select enabled from doji_readiness_private.settings where id),false) then
  return jsonb_build_object('status','disabled');end if;
 select id into current_id from public.daily_events where fires_at<=observed order by fires_at desc,id desc limit 1;
 select id into next_id from public.daily_events where fires_at>observed and closed_at is null order by fires_at,id limit 1;
 if current_id is not null then current_read:=public.inspect_doji_readiness_v1(current_id)||jsonb_build_object('audience',
  case when exists(select 1 from public.daily_event_audience where daily_event_id=current_id) then 'selected_members' else 'all_members' end);end if;
 if next_id is not null then next_read:=public.inspect_doji_readiness_v1(next_id)||jsonb_build_object('audience',
  case when exists(select 1 from public.daily_event_audience where daily_event_id=next_id) then 'selected_members' else 'all_members' end);end if;
 if (current_id is not null and current_read->>'enabled' is distinct from 'true')
  or (next_id is not null and next_read->>'enabled' is distinct from 'true') then
  return jsonb_build_object('status','disabled');end if;
 return jsonb_build_object('status','ready','observed_at',observed,'current',current_read,'next',next_read);
end$$;

create function platform_progress_private.cleanup_v1() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare observed timestamptz:=statement_timestamp(); media jsonb; accounts jsonb;
begin
 -- Classification is not deletion authorization. Only the existing worker can
 -- verify active references, exact object versions and provider availability.
 with sample as materialized (
  select * from public.media_objects_pending_delete order by created_at,id limit 101
 ), examined as materialized (
  select p.*,exists(select 1 from public.moderation_media_objects m
    where m.bucket=p.bucket_id and m.object_path=p.object_path) as held,
   (p.claimed_at>observed-interval '10 minutes' or exists(
    select 1 from public.media_cleanup_reservations r where r.bucket=p.bucket_id and r.object_path=p.object_path
     and r.completed_at is null and r.lease_until>observed-interval '1 minute')) as leased
  from (select * from sample order by created_at,id limit 100) p
 ) select jsonb_build_object('count',count(*),'limited',(select count(*)>100 from sample),
   'oldest_at',min(created_at),'held',count(*) filter(where held),
   'waiting',count(*) filter(where not held and coalesce(leased,false)),
   'pending',count(*) filter(where not held and not coalesce(leased,false))) into media from examined;
 with sample as materialized (
  select * from public.account_deletion_cleanup order by requested_at,user_id limit 101
 ), examined as materialized (
  select c.*,exists(select 1 from auth.users u where u.id=c.user_id) as retained,
   (c.retry_at>observed or (c.claim_token is not null and c.claimed_at>observed-interval '15 minutes')) as waiting
  from (select * from sample order by requested_at,user_id limit 100) c
 ) select jsonb_build_object('count',count(*),'limited',(select count(*)>100 from sample),
   'oldest_at',min(requested_at),'retained',count(*) filter(where retained),
   'waiting',count(*) filter(where not retained and coalesce(waiting,false)),
   'pending',count(*) filter(where not retained and not coalesce(waiting,false)),
   'retry_at',min(retry_at) filter(where retry_at>observed)) into accounts from examined;
 return jsonb_build_object('status','ready','observed_at',observed,'media',media,'accounts',accounts);
end$$;

create function platform_progress_private.enrich_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare readiness jsonb; cleanup jsonb;
begin
 if not coalesce((select enabled from platform_progress_private.settings where id),false)
  or not exists(select 1 from employee_health_snapshot_private.settings
    where id and enabled and project_ref='ohrcupagdoilkwhecict') then
  new.workflows:=new.workflows||jsonb_build_object('progress',jsonb_build_object('status','disabled'));
  return new;
 end if;
 begin readiness:=platform_progress_private.readiness_v1();
 exception when others or query_canceled then readiness:=jsonb_build_object('status','unavailable');end;
 begin cleanup:=platform_progress_private.cleanup_v1();
 exception when others or query_canceled then cleanup:=jsonb_build_object('status','unavailable');end;
 new.workflows:=new.workflows||jsonb_build_object('progress',jsonb_build_object(
  'status','ready','readiness',readiness,'cleanup',cleanup));
 return new;
end$$;
revoke all on all functions in schema platform_progress_private from public,anon,authenticated,service_role;
-- The collector uses INSERT ON CONFLICT: BEFORE INSERT enriches excluded.workflows
-- once, including the update path. A second UPDATE hook would double every probe.
create trigger platform_progress_enrich before insert
 on employee_health_snapshot_private.snapshot for each row execute function platform_progress_private.enrich_v1();
commit;
