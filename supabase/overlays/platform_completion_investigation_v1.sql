-- Staging-only monitoring evidence. No member command, reward or scheduler changes.
begin;
set local lock_timeout='250ms';
set local statement_timeout='8s';
create schema platform_completion_investigation_private;
revoke all on schema platform_completion_investigation_private from public,anon,authenticated,service_role;
create table platform_completion_investigation_private.settings(
 id boolean primary key default true check(id),enabled boolean not null default false,
 original_read text not null,installed_read text
);
insert into platform_completion_investigation_private.settings(original_read)
 select pg_get_functiondef('platform_completion_private.read_v1(timestamptz)'::regprocedure);
-- Preserve the qualified fallback without rewriting an already-applied overlay.
do $$declare original text;begin
 select original_read into original from platform_completion_investigation_private.settings;
 execute replace(original,'platform_completion_private.read_v1(',
  'platform_completion_investigation_private.baseline_v1(');
end$$;
create table platform_completion_investigation_private.incidents(
 id bigint generated always as identity primary key,event_id uuid not null,participant_id uuid not null,
 reason text not null check(reason in('invalid_time','missing_receipt','missing_ledger','mismatch','duplicate')),
 opened_at timestamptz not null,last_observed_at timestamptz not null,recovered_at timestamptz,
 first_evidence jsonb not null,last_evidence jsonb not null,recovery_evidence jsonb,
 check(octet_length(first_evidence::text)<=4096 and octet_length(last_evidence::text)<=4096
  and octet_length(recovery_evidence::text)<=4096)
);
create unique index completion_investigation_open on platform_completion_investigation_private.incidents
 (event_id,participant_id,reason) where recovered_at is null;
create index completion_investigation_recent on platform_completion_investigation_private.incidents
 ((recovered_at is null) desc,id desc);
create table platform_completion_investigation_private.watermark(id boolean primary key check(id),observed_at timestamptz not null);
alter table platform_completion_investigation_private.settings enable row level security;
alter table platform_completion_investigation_private.incidents enable row level security;
alter table platform_completion_investigation_private.watermark enable row level security;
revoke all on all tables in schema platform_completion_investigation_private from public,anon,authenticated,service_role;
revoke all on all sequences in schema platform_completion_investigation_private from public,anon,authenticated,service_role;

create function platform_completion_investigation_private.capture_v1(p_reading jsonb,p_at timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb;problem text;history jsonb;event uuid;previous timestamptz;total integer;
begin
 if p_at is null or not isfinite(p_at) or p_at<clock_timestamp()-interval '3 minutes'
  or p_at>clock_timestamp()+interval '30 seconds' then return jsonb_build_object('status','unavailable');end if;
 select observed_at into previous from platform_completion_investigation_private.watermark where id for update;
 if previous is not null and p_at<=previous then return jsonb_build_object('status','unavailable');end if;
 if p_reading->>'status'='ready' and (p_reading->>'observed_at')::timestamptz=p_at then
  event:=(p_reading->>'event_id')::uuid;
  for item in select value from jsonb_array_elements(p_reading->'records') loop
   for problem in select jsonb_array_elements_text(item->'issues') loop
    insert into platform_completion_investigation_private.incidents
     (event_id,participant_id,reason,opened_at,last_observed_at,first_evidence,last_evidence)
    values(event,(item->>'participant_id')::uuid,problem,p_at,p_at,item,item)
    on conflict(event_id,participant_id,reason) where recovered_at is null
    do update set last_observed_at=p_at,last_evidence=item;
   end loop;
   -- Absence, policy drift, a capped sample or a new occurrence cannot prove recovery.
   if not (p_reading->>'limited')::boolean and (p_reading->>'unverified')::integer=0
    and item->>'outcome'='matched' and item->'issues'='[]'::jsonb then
    update platform_completion_investigation_private.incidents set recovered_at=p_at,recovery_evidence=item
     where event_id=event and participant_id=(item->>'participant_id')::uuid and recovered_at is null;
   end if;
  end loop;
 end if;
 insert into platform_completion_investigation_private.watermark values(true,p_at)
  on conflict(id) do update set observed_at=excluded.observed_at;
 select count(*),coalesce(jsonb_agg(to_jsonb(i) order by (recovered_at is null) desc,id desc),'[]')
 into total,history from (select * from platform_completion_investigation_private.incidents
  order by (recovered_at is null) desc,id desc limit 26) i;
 return jsonb_build_object('status','ready','observed_at',p_at,'limited',total>25,
  'incidents',(select coalesce(jsonb_agg(value),'[]') from jsonb_array_elements(history) with ordinality as h(value,n) where n<=25));
end$$;
create function platform_completion_investigation_private.enrich_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare history jsonb;
begin
 if not exists(select 1 from platform_completion_investigation_private.settings where id and enabled)
  or not exists(select 1 from employee_health_snapshot_private.settings where id and enabled and project_ref='ohrcupagdoilkwhecict')
  then return new;end if;
 begin history:=platform_completion_investigation_private.capture_v1(new.workflows->'completion',new.stored_at);
 exception when others or query_canceled then history:=jsonb_build_object('status','unavailable');end;
 new.workflows:=new.workflows||jsonb_build_object('completion_investigation',history);
 return new;
end$$;
create trigger zzzz_completion_investigation before insert on employee_health_snapshot_private.snapshot
 for each row execute function platform_completion_investigation_private.enrich_v1();
revoke all on all functions in schema platform_completion_investigation_private from public,anon,authenticated,service_role;
commit;
