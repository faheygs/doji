-- Additive Staging diagnostics only. No auth tables, member commands, grants or policies change.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $$begin
 if not exists(select 1 from employee_health_snapshot_private.settings where id and enabled
  and project_ref='ohrcupagdoilkwhecict') or not exists(select 1 from submission_reporting_private.settings where enabled)
 then raise exception 'Enabled Staging reporting required';end if;
end$$;
create schema account_monitoring_private;
revoke all on schema account_monitoring_private from public,anon,authenticated,service_role;
create table account_monitoring_private.settings(
 id boolean primary key default true check(id),enabled boolean not null default false,
 previous_ingest text not null,previous_read text not null,previous_history text not null
);
alter table account_monitoring_private.settings enable row level security;
revoke all on all tables in schema account_monitoring_private from public,anon,authenticated,service_role;
insert into account_monitoring_private.settings values(true,false,
 pg_get_functiondef('public.record_submission_report_v2(uuid,jsonb)'::regprocedure),
 pg_get_functiondef('public.get_mobile_workflow_counts_v1()'::regprocedure),
 pg_get_functiondef('submission_reporting_private.read_v2()'::regprocedure));
create index account_monitoring_received on submission_reporting_private.history(received_at desc,slot);

create function account_monitoring_private.read_v1() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',s.enabled,'limited',
  coalesce((select last_limited_at>=now()-interval '30 days' from submission_reporting_private.settings where id),false)
  or (select count(*)>25 from (select 1 from submission_reporting_private.history
   where received_at>=now()-interval '30 days' and events->-1->>'phase' in
    ('sign_in','sign_up','session_restore','session_refresh','profile_save') order by received_at desc,slot limit 26) t),
  'rows',case when s.enabled then (select coalesce(jsonb_agg(jsonb_build_object(
   'journey',h.journey,'platform',h.platform,'received_at',h.received_at,'events',h.events,'limited',h.limited)
   order by h.received_at desc,h.slot),'[]') from (select * from submission_reporting_private.history
   where received_at>=now()-interval '30 days' and events->-1->>'phase' in
    ('sign_in','sign_up','session_restore','session_refresh','profile_save') order by received_at desc,slot limit 25) h)
   else '[]'::jsonb end) from account_monitoring_private.settings s where id;
$$;
revoke all on function account_monitoring_private.read_v1() from public,anon,authenticated,service_role;

-- Patch only fixed diagnostic allowlists; retain admission, byte/rate/storage bounds and exact retries.
do $$declare original text; candidate text; needle text;
begin
 select previous_ingest into original from account_monitoring_private.settings;
 needle := $n$or event->>'phase' not in ('upload','submit','receipt','feed') or event->>'outcome' not in ('failed','confirmed','rendered')$n$;
 if strpos(original,needle)=0 then raise exception 'Unexpected diagnostic ingestion definition';end if;
 candidate:=replace(original,needle,$n$or event->>'phase' not in ('upload','submit','receipt','feed','sign_in','sign_up','session_restore','session_refresh','profile_save')
   or (event->>'phase' in ('upload','submit','receipt','feed') and event->>'outcome' not in ('failed','confirmed','rendered'))
   or (event->>'phase' not in ('upload','submit','receipt','feed') and (
    not exists(select 1 from account_monitoring_private.settings where enabled)
    or event->>'outcome' not in ('failed','confirmed','unconfirmed','rejected','signed_out','confirmation_needed')
    or (event->>'outcome'='signed_out' and event->>'phase'<>'session_restore')
    or (event->>'outcome'='confirmation_needed' and event->>'phase'<>'sign_up')))$n$);
 needle:=$n$-- Conservative collision handling: never overwrite another journey's retained evidence.$n$;
 if strpos(candidate,needle)=0 then raise exception 'Unexpected diagnostic admission definition';end if;
 candidate:=replace(candidate,needle,$n$
 if exists(select 1 from jsonb_array_elements(p_batch->'observations') e
   group by e->>'journey' having count(distinct e->>'phase')>1 and bool_or(e->>'phase' not in ('upload','submit','receipt','feed')))
 or exists(select 1 from jsonb_array_elements(p_batch->'observations') e join submission_reporting_private.history h
   on h.slot=(('x'||substr(md5(actor_digest||(e->>'journey')),1,3))::bit(12)::integer)
   and h.actor_hash=actor_digest and h.journey=e->>'journey'
   where h.events->0->>'phase'<>e->>'phase' and (h.events->0->>'phase' not in ('upload','submit','receipt','feed')
     or e->>'phase' not in ('upload','submit','receipt','feed')))
 then raise exception using errcode='22023',message='Mixed diagnostic operations';end if;
 -- Conservative collision handling: never overwrite another journey's retained evidence.
 $n$);
 execute candidate;
 select previous_history into original from account_monitoring_private.settings;
 needle:='last_failed_at is not null and received_at';
 if strpos(original,needle)=0 then raise exception 'Unexpected diagnostic history definition';end if;
 execute replace(original,needle,$n$phase in ('upload','submit','receipt','feed') and last_failed_at is not null and received_at$n$);
 select previous_read into original from account_monitoring_private.settings;
 needle := $n$'submission_history',case$n$;
 if strpos(original,needle)=0 then raise exception 'Unexpected diagnostic read definition';end if;
 execute replace(original,needle,$n$'account_history',case when s.enabled then account_monitoring_private.read_v1() else null end,
  'submission_history',case$n$);
end$$;
commit;
