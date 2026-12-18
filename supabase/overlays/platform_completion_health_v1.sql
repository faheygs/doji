-- Monitoring only. Enable separately in Staging after qualification.
begin;
set local lock_timeout='250ms';
set local statement_timeout='8s';
create schema platform_completion_private;
revoke all on schema platform_completion_private from public,anon,authenticated,service_role;
create table platform_completion_private.settings(
 id boolean primary key default true check(id), enabled boolean not null default false,
 contract_hash text not null
);
create function platform_completion_private.contract_v1() returns text
language sql stable set search_path='' as $$
 select md5(string_agg(pg_get_functiondef(p.oid),'|' order by p.oid)) from pg_proc p
 where p.oid in ('sparks_economy_v2_private.complete(public.user_events)'::regprocedure,
 'sparks_economy_v2_private.completion_amount(numeric,boolean)'::regprocedure,
 'sparks_economy_v2_private.claim(uuid,text,uuid,integer,text)'::regprocedure,
 'public.award_sparks(uuid,integer,text,text)'::regprocedure,
 'public.trg_user_event_complete()'::regprocedure)
$$;
insert into platform_completion_private.settings(contract_hash)
 values(platform_completion_private.contract_v1());
create table platform_completion_private.last_check(
 id boolean primary key default true check(id), event_id uuid not null,
 failed_at timestamptz, recovered_at timestamptz
);
alter table platform_completion_private.settings enable row level security;
alter table platform_completion_private.last_check enable row level security;
revoke all on all tables in schema platform_completion_private from public,anon,authenticated,service_role;
-- Bounded exact-reference probes; no uniqueness constraint or reward behavior change.
create index platform_completion_ledger_ref_idx on public.spark_ledger(user_id,ref_id);

create function platform_completion_private.read_v1(p_at timestamptz) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare event public.daily_events; participant record; receipt record; ledger record;
 enabled_at timestamptz; checked integer:=0; invalid integer:=0; matched integer:=0;
 missing integer:=0; mismatched integer:=0; duplicate integer:=0; unverified integer:=0;
 awards integer:=0; limited boolean:=false; applicable boolean; sample jsonb;
begin
 if not exists(select 1 from platform_completion_private.settings where id and enabled)
  then return jsonb_build_object('status','disabled');end if;
 if not exists(select 1 from platform_completion_private.settings
  where id and contract_hash=platform_completion_private.contract_v1())
  then return jsonb_build_object('status','unsupported');end if;
 select * into event from public.daily_events where fires_at<=p_at order by fires_at desc,id desc limit 1;
 if not found then return jsonb_build_object('status','empty','observed_at',p_at);end if;
 select enabled_from into enabled_at from sparks_economy_v2_private.settings where singleton;
 applicable:=enabled_at is not null and enabled_at<=p_at and event.fires_at>=enabled_at;
 -- Uses the existing (daily_event_id,status,user_id) index. Includes malformed timestamps.
 for participant in select u.*,p.is_banned,p.is_demo_account from
  (select * from public.user_events where daily_event_id=event.id and status in ('completed','late')
   order by status,user_id limit 101) u left join public.profiles p on p.id=u.user_id
 loop
  if checked=100 then limited:=true;exit;end if;
  checked:=checked+1;
  if participant.completed_at is null or not isfinite(participant.completed_at)
   or participant.completed_at<event.fires_at or participant.completed_at>p_at+interval '30 seconds'
   then invalid:=invalid+1;end if;
  if not applicable then unverified:=unverified+1;continue;end if;
  select * into receipt from sparks_economy_v2_private.receipts
   where user_id=participant.user_id and kind='completion' and subject=participant.id;
  if not found then
   -- Current eligibility cannot prove historical eligibility. Never invent an award obligation.
   if participant.is_banned is true or participant.is_demo_account is true then
    unverified:=unverified+1;
   else missing:=missing+1;end if;
   continue;
  end if;
  select count(*) as entries,min(delta) as amount,min(reason) as reason into ledger from
   (select delta,reason from public.spark_ledger where user_id=participant.user_id
    and ref_id='economy_v2:completion:'||participant.id::text limit 2) l;
  if ledger.entries>1 then duplicate:=duplicate+1;
  elsif ledger.entries=0 then missing:=missing+1;
  elsif ledger.amount<>receipt.amount or ledger.reason<>'challenge_complete'
   or (participant.buy_in_at is not null and receipt.amount<>5)
   or (participant.buy_in_at is null and receipt.amount not in (10,13,17,20))
   then mismatched:=mismatched+1;
  else matched:=matched+1;awards:=awards+receipt.amount;end if;
 end loop;
 sample:=jsonb_build_object('status','ready','observed_at',p_at,'event_id',event.id,
  'scheduled_at',event.fires_at,'policy',case when applicable then 'economy_v2' else 'not_covered' end,
  'checked',checked,'limited',limited,'invalid',invalid,'matched',matched,'missing',missing,
  'mismatched',mismatched,'duplicate',duplicate,'unverified',unverified,'sparks',awards);
 return sample;
end$$;

create function platform_completion_private.enrich_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare reading jsonb; previous platform_completion_private.last_check;
 issues integer; event uuid;
begin
 if not exists(select 1 from employee_health_snapshot_private.settings where id and enabled
  and project_ref='ohrcupagdoilkwhecict') then return new;end if;
 begin
  reading:=platform_completion_private.read_v1(new.stored_at);
  if reading->>'status'='ready' then
   event:=(reading->>'event_id')::uuid;
   issues:=(reading->>'invalid')::integer+(reading->>'missing')::integer+
    (reading->>'mismatched')::integer+(reading->>'duplicate')::integer;
   select * into previous from platform_completion_private.last_check where id and event_id=event;
   if issues>0 then previous.failed_at:=new.stored_at;previous.recovered_at:=null;
   elsif previous.failed_at is not null and previous.recovered_at is null
    and (reading->>'checked')::integer>0 and not (reading->>'limited')::boolean
    and (reading->>'unverified')::integer=0 then previous.recovered_at:=new.stored_at;end if;
   insert into platform_completion_private.last_check values(true,event,previous.failed_at,previous.recovered_at)
    on conflict(id) do update set event_id=excluded.event_id,failed_at=excluded.failed_at,recovered_at=excluded.recovered_at;
   reading:=reading||jsonb_build_object('failed_at',previous.failed_at,'recovered_at',previous.recovered_at);
  end if;
 exception when others or query_canceled then reading:=jsonb_build_object('status','unavailable');end;
 -- Independent of progress/incident gates; source failure cannot remove other readings.
 new.workflows:=new.workflows||jsonb_build_object('completion',reading);
 return new;
end$$;
revoke all on all functions in schema platform_completion_private from public,anon,authenticated,service_role;
create trigger zzz_platform_completion_enrich before insert on employee_health_snapshot_private.snapshot
 for each row execute function platform_completion_private.enrich_v1();
commit;
