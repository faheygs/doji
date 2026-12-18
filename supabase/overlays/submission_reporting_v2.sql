-- Staging-only diagnostic capture. Member writes, eligibility, rewards and auth are untouched.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $$begin
 if not exists(select 1 from employee_health_snapshot_private.settings where id and enabled
   and project_ref='ohrcupagdoilkwhecict') then raise exception 'Staging health binding required';end if;
end$$;
create schema submission_reporting_private;
revoke all on schema submission_reporting_private from public,anon,authenticated,service_role;
create table submission_reporting_private.settings(
 id boolean primary key default true check(id), enabled boolean not null default false,
 previous_read text not null, last_limited_at timestamptz
);
insert into submission_reporting_private.settings(id,previous_read)
 select true,pg_get_functiondef('public.get_mobile_workflow_counts_v1()'::regprocedure);
-- Fixed admission slots and history slots bound storage even for forged device reports.
create table submission_reporting_private.admission(
 slot integer primary key check(slot between 0 and 65535), actor_hash text not null,
 batch_id text not null, batch_hash text not null, accepted_at timestamptz not null,
 limited boolean not null default false
);
create table submission_reporting_private.receipts(
 slot integer primary key check(slot between 0 and 65535), actor_hash text not null,
 batch_id text not null,batch_hash text not null,accepted_at timestamptz not null
);
create table submission_reporting_private.history(
 slot integer primary key check(slot between 0 and 4095), actor_hash text not null,
 journey text not null, platform text not null check(platform in ('ios','android')),
 sequence integer not null, phase text, first_failed_at timestamptz, last_failed_at timestamptz,
 recovered_at timestamptz, observed_at timestamptz not null, received_at timestamptz not null,
 events jsonb not null default '[]', limited boolean not null default false
);
create index submission_reporting_history_received on submission_reporting_private.history(received_at desc,slot) where last_failed_at is not null;
alter table submission_reporting_private.settings enable row level security;
alter table submission_reporting_private.admission enable row level security;
alter table submission_reporting_private.receipts enable row level security;
alter table submission_reporting_private.history enable row level security;
revoke all on all tables in schema submission_reporting_private from public,anon,authenticated,service_role;

create function public.record_submission_report_v2(p_actor uuid,p_batch jsonb)
returns text language plpgsql security definer set search_path='' set lock_timeout='250ms' set statement_timeout='2s' as $$
declare at timestamptz:=clock_timestamp(); salt uuid; actor_digest text; digest text; position integer; receipt_slot integer;
 admission submission_reporting_private.admission%rowtype; existing submission_reporting_private.history%rowtype;
 receipt submission_reporting_private.receipts%rowtype;
 event jsonb; row jsonb; bucket timestamptz; hour_slot smallint; event_time timestamptz;
 event_rank integer; failure_rank integer; events jsonb; overflow boolean; journey_slot integer;
begin
 if not exists(select 1 from submission_reporting_private.settings where id and enabled) then return 'disabled';end if;
 select s.salt into salt from mobile_workflow_private.settings s where id and enabled for share;
 if salt is null then return 'disabled';end if;
 if p_actor is null or p_batch is null or jsonb_typeof(p_batch)<>'object' or octet_length(p_batch::text)>16384
  or (select array_agg(key order by key) from jsonb_object_keys(p_batch) key) is distinct from
    array['id','issuedAt','limited','observations','platform','rows','version']
  or p_batch->'version' is distinct from '2'::jsonb or jsonb_typeof(p_batch->'limited') is distinct from 'boolean'
  or jsonb_typeof(p_batch->'id') is distinct from 'string' or (p_batch->>'id') !~ '^wf:[a-z0-9:-]{10,180}$'
  or jsonb_typeof(p_batch->'issuedAt') is distinct from 'number' or (p_batch->>'issuedAt') !~ '^[0-9]{1,16}$'
  or (p_batch->>'issuedAt')::numeric < extract(epoch from at)*1000-86400000
  or (p_batch->>'issuedAt')::numeric > extract(epoch from at)*1000+30000
  or jsonb_typeof(p_batch->'platform') is distinct from 'string'
  or p_batch->>'platform' not in ('ios','android') or jsonb_typeof(p_batch->'rows') is distinct from 'array'
  or jsonb_typeof(p_batch->'observations') is distinct from 'array' then
  raise exception using errcode='22023',message='Invalid submission report';end if;
 if jsonb_array_length(p_batch->'rows')>30 or jsonb_array_length(p_batch->'observations')>24
  or jsonb_array_length(p_batch->'rows')+jsonb_array_length(p_batch->'observations')=0 then
  raise exception using errcode='22023',message='Invalid submission report bounds';end if;
 for row in select value from jsonb_array_elements(p_batch->'rows') loop
  if jsonb_typeof(row)<>'object' or (select array_agg(key order by key) from jsonb_object_keys(row) key)
   is distinct from array['capped','count','outcome','phase']
   or jsonb_typeof(row->'phase') is distinct from 'string' or jsonb_typeof(row->'outcome') is distinct from 'string'
   or row->>'phase' not in ('upload','submit','receipt','feed','profile_read','doji_read','feed_read','social_read','economy_read','avatar_upload')
   or row->>'outcome' not in ('started','confirmed','request_failed','rendered')
   or (row->>'outcome'='rendered' and row->>'phase'<>'feed') or (row->>'phase'='feed' and row->>'outcome'='confirmed')
   or jsonb_typeof(row->'count') is distinct from 'number' or (row->>'count') !~ '^[0-9]{1,5}$'
   or (row->>'count')::integer not between 1 and 15000 or jsonb_typeof(row->'capped') is distinct from 'boolean' then
   raise exception using errcode='22023',message='Invalid report count';end if;
 end loop;
 if (select count(*)<>count(distinct (value->>'phase',value->>'outcome')) from jsonb_array_elements(p_batch->'rows'))
  or (select count(*)<>count(distinct value->>'sequence') from jsonb_array_elements(p_batch->'observations')) then
  raise exception using errcode='22023',message='Duplicate observation';end if;
 for event in select value from jsonb_array_elements(p_batch->'observations') loop
  if jsonb_typeof(event)<>'object' or (select array_agg(key order by key) from jsonb_object_keys(event) key)
   is distinct from array['elapsedMs','journey','observedAt','offline','outcome','phase','sequence']
   or jsonb_typeof(event->'journey') is distinct from 'string' or (event->>'journey') !~ '^diag:[a-z0-9:-]{10,170}$'
   or jsonb_typeof(event->'sequence') is distinct from 'number' or (event->>'sequence') !~ '^[0-9]{1,10}$'
   or (event->>'sequence')::bigint not between 1 and 1000000000
   or jsonb_typeof(event->'phase') is distinct from 'string' or jsonb_typeof(event->'outcome') is distinct from 'string'
   or event->>'phase' not in ('upload','submit','receipt','feed') or event->>'outcome' not in ('failed','confirmed','rendered')
   or (event->>'outcome'='rendered' and event->>'phase'<>'feed') or (event->>'phase'='feed' and event->>'outcome'='confirmed')
   or jsonb_typeof(event->'offline') is distinct from 'boolean'
   or jsonb_typeof(event->'elapsedMs') is distinct from 'number' or (event->>'elapsedMs') !~ '^[0-9]{1,8}$'
   or (event->>'elapsedMs')::bigint not between 0 and 86400000
   or jsonb_typeof(event->'observedAt') is distinct from 'number' or (event->>'observedAt') !~ '^[0-9]{1,16}$'
   or (event->>'observedAt')::numeric < extract(epoch from at)*1000-86400000
   or (event->>'observedAt')::numeric > least(extract(epoch from at)*1000+30000,(p_batch->>'issuedAt')::numeric+30000) then
   raise exception using errcode='22023',message='Invalid submission observation';end if;
 end loop;
 actor_digest:=md5(p_actor::text||salt::text);digest:=md5(p_batch::text);
 if exists(select 1 from jsonb_array_elements(p_batch->'observations')
   group by substr(md5(actor_digest||(value->>'journey')),1,3) having count(distinct value->>'journey')>1) then
   update submission_reporting_private.settings set last_limited_at=at where id;return 'limited';end if;
 position:=(('x'||substr(actor_digest,1,4))::bit(16)::integer);
 receipt_slot:=(('x'||substr(md5(actor_digest||(p_batch->>'id')),1,4))::bit(16)::integer);
 perform pg_advisory_xact_lock(72840,receipt_slot);
 select * into receipt from submission_reporting_private.receipts where slot=receipt_slot;
 if found and receipt.accepted_at>at-interval '25 hours' then
  if receipt.actor_hash<>actor_digest or receipt.batch_id<>p_batch->>'id' then
   update submission_reporting_private.settings set last_limited_at=at where id;return 'limited';end if;
  if receipt.batch_hash=digest then return 'duplicate';end if;
  raise exception using errcode='22023',message='Report key reused';
 end if;
 perform pg_advisory_xact_lock(72841,position);
 select * into admission from submission_reporting_private.admission where slot=position;
 if found then
  if admission.actor_hash=actor_digest and admission.batch_id=p_batch->>'id' then
   if admission.batch_hash=digest then return 'duplicate';end if;
   raise exception using errcode='22023',message='Report key reused';
  end if;
  if admission.accepted_at>at-interval '1 minute' then return 'limited';end if;
 end if;
 for journey_slot in select distinct (('x'||substr(md5(actor_digest||(value->>'journey')),1,3))::bit(12)::integer)
   from jsonb_array_elements(p_batch->'observations') order by 1 loop
  perform pg_advisory_xact_lock(72842,journey_slot);
 end loop;
 -- Conservative collision handling: never overwrite another journey's retained evidence.
 for event in select value from jsonb_array_elements(p_batch->'observations') loop
  journey_slot:=(('x'||substr(md5(actor_digest||(event->>'journey')),1,3))::bit(12)::integer);
  if exists(select 1 from submission_reporting_private.history h where h.slot=journey_slot
    and (h.actor_hash<>actor_digest or h.journey<>event->>'journey') and h.received_at>at-interval '30 days') then
    update submission_reporting_private.settings set last_limited_at=at where id;return 'limited';end if;
 end loop;
 insert into submission_reporting_private.receipts values(receipt_slot,actor_digest,p_batch->>'id',digest,at)
 on conflict(slot) do update set actor_hash=excluded.actor_hash,batch_id=excluded.batch_id,batch_hash=excluded.batch_hash,accepted_at=excluded.accepted_at;
 insert into submission_reporting_private.admission values(position,actor_digest,p_batch->>'id',digest,at,(p_batch->>'limited')::boolean)
 on conflict(slot) do update set actor_hash=excluded.actor_hash,batch_id=excluded.batch_id,batch_hash=excluded.batch_hash,
  accepted_at=excluded.accepted_at,limited=excluded.limited;
 bucket:=date_trunc('hour',at);hour_slot:=mod(floor(extract(epoch from bucket)/3600)::bigint,24)::smallint;
 for row in select value from jsonb_array_elements(p_batch->'rows') order by value->>'phase',value->>'outcome' loop
  insert into mobile_workflow_private.hours as h values(hour_slot,bucket,p_batch->>'platform',row->>'phase',row->>'outcome',(row->>'count')::bigint,(row->>'capped')::boolean,at)
  on conflict(slot,platform,phase,outcome) do update set hour=excluded.hour,
   count=case when h.hour=excluded.hour then least(1000000000,h.count+excluded.count) else excluded.count end,
   capped=excluded.capped or (h.hour=excluded.hour and (h.capped or h.count+excluded.count>1000000000)),received_at=at;
 end loop;
 for event in select value from jsonb_array_elements(p_batch->'observations') order by (value->>'sequence')::integer loop
  journey_slot:=(('x'||substr(md5(actor_digest||(event->>'journey')),1,3))::bit(12)::integer);
  select * into existing from submission_reporting_private.history where slot=journey_slot for update;
  if found and (existing.actor_hash<>actor_digest or existing.journey<>event->>'journey') then
   delete from submission_reporting_private.history where slot=journey_slot;existing:=null;
  end if;
  if existing.sequence is not null and existing.sequence >= (event->>'sequence')::integer then continue;end if;
  event_time:=to_timestamp((event->>'observedAt')::numeric/1000);
  if existing.observed_at is not null and event_time<existing.observed_at then
   update submission_reporting_private.history set limited=true where slot=journey_slot;
   update submission_reporting_private.settings set last_limited_at=at where id;
   continue;end if;
  events:=coalesce(existing.events,'[]')||jsonb_build_array(event);
  overflow:=jsonb_array_length(events)>24 or coalesce(existing.limited,false) or (p_batch->>'limited')::boolean;
  select coalesce(jsonb_agg(v order by n),'[]') into events from jsonb_array_elements(events) with ordinality as e(v,n)
   where n>jsonb_array_length(events)-24;
  event_rank:=case event->>'phase' when 'upload' then 1 when 'feed' then 3 else 2 end;
  failure_rank:=case existing.phase when 'upload' then 1 when 'feed' then 3 else 2 end;
  if event->>'outcome'='failed' then
   existing.phase:=event->>'phase';existing.first_failed_at:=coalesce(existing.first_failed_at,event_time);
   existing.last_failed_at:=event_time;existing.recovered_at:=null;
  elsif existing.last_failed_at is not null and event_rank>=failure_rank then existing.recovered_at:=coalesce(existing.recovered_at,event_time);end if;
  insert into submission_reporting_private.history values(journey_slot,actor_digest,event->>'journey',p_batch->>'platform',
   (event->>'sequence')::integer,existing.phase,existing.first_failed_at,existing.last_failed_at,existing.recovered_at,event_time,at,events,overflow)
  on conflict(slot) do update set sequence=excluded.sequence,phase=excluded.phase,first_failed_at=excluded.first_failed_at,
   last_failed_at=excluded.last_failed_at,recovered_at=excluded.recovered_at,observed_at=excluded.observed_at,
   received_at=excluded.received_at,events=excluded.events,limited=excluded.limited;
 end loop;
 if (p_batch->>'limited')::boolean then update submission_reporting_private.settings set last_limited_at=at where id;end if;
 return 'accepted';
end$$;
revoke all on function public.record_submission_report_v2(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.record_submission_report_v2(uuid,jsonb) to service_role;

create function submission_reporting_private.read_v2() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',s.enabled,'limited',coalesce(s.last_limited_at>=now()-interval '30 days',false) or (select count(*)>25 from
   (select 1 from submission_reporting_private.history where last_failed_at is not null and received_at>=now()-interval '30 days' order by received_at desc,slot limit 26) t),
  'rows',case when s.enabled then (select coalesce(jsonb_agg(jsonb_build_object('journey',h.journey,'platform',h.platform,
   'phase',h.phase,'first_failed_at',h.first_failed_at,'last_failed_at',h.last_failed_at,'recovered_at',h.recovered_at,
   'received_at',h.received_at,'events',h.events,'limited',h.limited) order by h.received_at desc,h.slot),'[]')
   from (select * from submission_reporting_private.history where last_failed_at is not null and received_at>=now()-interval '30 days' order by received_at desc,slot limit 25) h) else '[]'::jsonb end)
 from submission_reporting_private.settings s where id;
$$;
revoke all on function submission_reporting_private.read_v2() from public,anon,authenticated,service_role;
create or replace function public.get_mobile_workflow_counts_v1()
returns jsonb language sql security definer set search_path='' set statement_timeout='2s' as $$
 select jsonb_build_object('source','device_reported','enabled',s.enabled,'checked_at',clock_timestamp(),
  'rows',case when s.enabled then (select coalesce(jsonb_agg(jsonb_build_object('hour',h.hour,'platform',h.platform,
   'phase',h.phase,'outcome',h.outcome,'count',h.count,'capped',h.capped,'received_at',h.received_at)
   order by h.hour,h.platform,h.phase,h.outcome),'[]') from mobile_workflow_private.hours h
   where h.hour>=date_trunc('hour',now())-interval '23 hours') else '[]'::jsonb end,
  'submission_history',case when s.enabled then submission_reporting_private.read_v2() else null end)
 from mobile_workflow_private.settings s where id;
$$;
commit;
