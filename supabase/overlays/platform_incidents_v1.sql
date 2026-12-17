-- Staging-only, observation-side extension. No cleanup commands, jobs or alert delivery.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
create schema platform_incidents_private;
revoke all on schema platform_incidents_private from public,anon,authenticated,service_role;
create table platform_incidents_private.settings(id boolean primary key default true check(id),enabled boolean not null default false);
insert into platform_incidents_private.settings values(true,false);
create table platform_incidents_private.latest(
 signal text primary key check(signal in('current_doji','next_doji','readiness_read','cleanup_read','cleanup_run')),
 observed_at timestamptz, state text not null default 'unknown' check(state in('unknown','passed','failed','waiting')),
 scope text, reason text, streak integer not null default 0, first_failed_at timestamptz
);
insert into platform_incidents_private.latest(signal) values('current_doji'),('next_doji'),('readiness_read'),('cleanup_read'),('cleanup_run');
create table platform_incidents_private.incidents(
 id bigint generated always as identity primary key, signal text not null references platform_incidents_private.latest(signal),
 scope text, reason text not null, phase text, opened_at timestamptz not null,last_observed_at timestamptz not null,
 ended_at timestamptz,ended_reason text check(ended_reason in('recovered','superseded')),
 check((ended_at is null)=(ended_reason is null))
);
create unique index platform_incidents_open on platform_incidents_private.incidents(signal) where ended_at is null;
create index platform_incidents_recent on platform_incidents_private.incidents((ended_at is null) desc,id desc);
alter table platform_incidents_private.settings enable row level security;
alter table platform_incidents_private.latest enable row level security;
alter table platform_incidents_private.incidents enable row level security;
revoke all on all tables in schema platform_incidents_private from public,anon,authenticated,service_role;
revoke all on all sequences in schema platform_incidents_private from public,anon,authenticated,service_role;

-- Called only inside the serialized snapshot capture. Source gaps reset admission,
-- never close incidents. Changed occurrences/issues are superseded, not recovered.
create function platform_incidents_private.observe_v1(
 p_signal text,p_at timestamptz,p_state text,p_scope text,p_reason text,p_immediate boolean default false
) returns void language plpgsql security definer set search_path='' as $$
declare previous platform_incidents_private.latest; active platform_incidents_private.incidents;
 v_streak integer:=0; first_failure timestamptz;
begin
 select * into strict previous from platform_incidents_private.latest where signal=p_signal for update;
 if previous.observed_at is not null and p_at<=previous.observed_at then return;end if;
 if p_state not in('unknown','passed','failed','waiting') or p_at is null or not isfinite(p_at)
  or (p_state='failed' and p_reason is null) then raise exception 'Invalid platform observation';end if;
 select * into active from platform_incidents_private.incidents where signal=p_signal and ended_at is null;
 if p_state='failed' then
  v_streak:=case when previous.state='failed' and previous.scope is not distinct from p_scope
   and previous.reason=p_reason and p_at-previous.observed_at<=interval '3 minutes'
   then least(previous.streak+1,3) else 1 end;
  first_failure:=case when v_streak>1 then previous.first_failed_at else p_at end;
 end if;
 if active.id is not null and p_state in('passed','failed') then
  if active.scope is distinct from p_scope or (p_state='failed' and active.reason<>p_reason) then
   update platform_incidents_private.incidents set ended_at=p_at,ended_reason='superseded' where id=active.id;
  elsif p_state='passed' then
   update platform_incidents_private.incidents set ended_at=p_at,ended_reason='recovered' where id=active.id;
  else
   update platform_incidents_private.incidents set last_observed_at=p_at where id=active.id;
  end if;
 end if;
 if p_state='failed' and (p_immediate or v_streak>=3) then
  insert into platform_incidents_private.incidents(signal,scope,reason,opened_at,last_observed_at)
   values(p_signal,p_scope,p_reason,first_failure,p_at)
  on conflict(signal) where ended_at is null do update set last_observed_at=excluded.last_observed_at;
 end if;
 update platform_incidents_private.latest set observed_at=p_at,state=p_state,scope=p_scope,
  reason=p_reason,streak=v_streak,first_failed_at=first_failure where signal=p_signal;
end$$;

create function platform_incidents_private.occurrence_v1(p_signal text,p_at timestamptz,p_item jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare state text:='unknown'; reason text; scope text;
begin
 scope:=(p_item->>'scheduled_at')||case when p_item->>'phase'='closed' then ':closed' else '' end;
 if p_item->>'state' in('checked','needs_attention') then
  reason:=case when p_item->'issues' ? 'invalid_schedule' then 'invalid_schedule'
   when p_item->'issues' ? 'invalid_participation_window' then 'invalid_participation_window'
   when p_item->'issues' ? 'invalid_poll_options' then 'invalid_poll_options'
   when p_item->'issues' ? 'poll_card_unavailable' then 'poll_card_unavailable'
   when p_item->>'phase'='awaiting_activation' then 'awaiting_activation'
   when p_item->>'phase'='elapsed' then 'awaiting_close' end;
  state:=case when reason is null then 'passed' else 'failed' end;
 end if;
 perform platform_incidents_private.observe_v1(p_signal,p_at,state,scope,reason);
end$$;

create function platform_incidents_private.capture_v1(p_progress jsonb,p_at timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare readiness jsonb:=p_progress->'readiness'; cleanup jsonb:=p_progress->'cleanup';
 attempt workflow_health_private.receipts; media_until timestamptz; account_until timestamptz;
 history jsonb; latest jsonb;
begin
 -- Do not refresh or recover evidence from an out-of-date/replayed cache payload.
 if p_at<clock_timestamp()-interval '3 minutes' or p_at>clock_timestamp()+interval '30 seconds' then
  return jsonb_build_object('status','unavailable');end if;
 perform platform_incidents_private.observe_v1('readiness_read',p_at,
  case readiness->>'status' when 'ready' then 'passed' when 'unavailable' then 'failed' else 'unknown' end,
  null,case when readiness->>'status'='unavailable' then 'readiness_unavailable' end);
 perform platform_incidents_private.observe_v1('cleanup_read',p_at,
  case cleanup->>'status' when 'ready' then 'passed' when 'unavailable' then 'failed' else 'unknown' end,
  null,case when cleanup->>'status'='unavailable' then 'cleanup_unavailable' end);
 perform platform_incidents_private.occurrence_v1('current_doji',p_at,
  case when readiness->>'status'='ready' then readiness->'current' end);
 perform platform_incidents_private.occurrence_v1('next_doji',p_at,
  case when readiness->>'status'='ready' then readiness->'next' end);
 if exists(select 1 from workflow_health_private.settings where id and observations_enabled) then
  select * into attempt from workflow_health_private.receipts where workflow='maintenance'
   order by observed_at desc limit 1;
 end if;
 -- A deferred run is not a failed run, nor proof that an earlier failure recovered.
 if attempt.observed_at is not null then
  perform platform_incidents_private.observe_v1('cleanup_run',attempt.observed_at,
   case attempt.outcome when 'failed' then 'failed' when 'succeeded' then 'passed' else 'waiting' end,
   null,case when attempt.outcome='failed' then 'cleanup_failed' end,true);
  if attempt.outcome='failed' then
   update platform_incidents_private.incidents set phase=attempt.phase
    where signal='cleanup_run' and ended_at is null and last_observed_at=attempt.observed_at;
  end if;
 end if;
 -- Indexed, oldest-first samples only; expiry is eligibility, not a promised run time.
 select min(greatest(p.claimed_at+interval '10 minutes',r.lease_until+interval '1 minute'))
  filter(where greatest(p.claimed_at+interval '10 minutes',r.lease_until+interval '1 minute')>p_at)
 into media_until from (select bucket_id,object_path,claimed_at from public.media_objects_pending_delete
  order by created_at,id limit 100) p
 left join public.media_cleanup_reservations r on r.bucket=p.bucket_id and r.object_path=p.object_path and r.completed_at is null
 where not exists(select 1 from public.moderation_media_objects m where m.bucket=p.bucket_id and m.object_path=p.object_path);
 select min(greatest(c.retry_at,case when c.claim_token is not null then c.claimed_at+interval '15 minutes' end))
  filter(where greatest(c.retry_at,case when c.claim_token is not null then c.claimed_at+interval '15 minutes' end)>p_at)
 into account_until from (select * from public.account_deletion_cleanup order by requested_at,user_id limit 100) c
 where not exists(select 1 from auth.users u where u.id=c.user_id);
 select jsonb_agg(to_jsonb(l)-array['scope','streak','first_failed_at'] order by signal) into latest
  from platform_incidents_private.latest l;
 select coalesce(jsonb_agg(to_jsonb(i)-'scope' order by (ended_at is null) desc,id desc),'[]') into history
  from (select * from platform_incidents_private.incidents order by (ended_at is null) desc,id desc limit 25) i;
 return jsonb_build_object('status','ready','observed_at',p_at,'latest',latest,'incidents',history,
  'open_signals',(select coalesce(jsonb_agg(signal order by signal),'[]') from platform_incidents_private.incidents where ended_at is null),
  'media_wait_until',media_until,'account_wait_until',account_until,
  'last_attempt',case when attempt.observed_at is null then null else
   jsonb_build_object('outcome',attempt.outcome,'phase',attempt.phase,'observed_at',attempt.observed_at) end);
end$$;

create function platform_incidents_private.enrich_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare details jsonb;
begin
 if not coalesce((select enabled from platform_incidents_private.settings where id),false)
  or not exists(select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref='ohrcupagdoilkwhecict')
  or not coalesce((select enabled from platform_progress_private.settings where id),false) then
  details:=jsonb_build_object('status','disabled');
 else
  begin details:=platform_incidents_private.capture_v1(new.workflows->'progress',new.stored_at);
  exception when others or query_canceled then details:=jsonb_build_object('status','unavailable');end;
 end if;
 new.workflows:=jsonb_set(new.workflows,'{progress,details}',details);
 return new;
end$$;
revoke all on all functions in schema platform_incidents_private from public,anon,authenticated,service_role;
-- PostgreSQL runs same-kind triggers in name order. Existing progress enrichment runs first.
create trigger zz_platform_incidents_enrich before insert on employee_health_snapshot_private.snapshot
 for each row execute function platform_incidents_private.enrich_v1();
commit;
