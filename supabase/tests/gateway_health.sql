begin;
create function pg_temp.check_health(v boolean,label text) returns text language plpgsql as $$begin
 if v is distinct from true then raise exception 'FAIL: %',label;end if;return 'PASS: '||label;end$$;
select pg_temp.check_health(not public.record_gateway_health_v1('ohrcupagdoilkwhecict','{}'),'default off');
update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict';
update gateway_health_private.settings set enabled=true;
select pg_temp.check_health(not public.record_gateway_health_v1('other','{}'),'mixed environment denied');
select pg_temp.check_health(not exists(select 1 from pg_roles r where r.rolname in ('anon','authenticated','doji_employee','doji_employee_application','doji_business')
 and (has_schema_privilege(r.rolname,'gateway_health_private','usage') or has_function_privilege(r.rolname,'public.record_gateway_health_v1(text,jsonb)','execute'))),'private permission boundary');
select pg_temp.check_health(not has_table_privilege('service_role','gateway_health_private.latest','select'),'no direct service read');
create function pg_temp.gateway_sample(t timestamptz,kind text) returns jsonb language sql as $$
 select jsonb_build_object('status','ready','attempted_at',t,'window_start',t-interval '6 minutes','window_end',t-interval '1 minute',
 'rows',(select jsonb_agg(jsonb_build_object('lane',lane,'count',case when kind='empty' then 0 else 1 end,
 'errors',case when kind='failed' then 1 else 0 end,'unknown',case when kind='unknown' then 1 else 0 end,
 'rejected',case when kind='rejected' then 1 else 0 end,'throttled',0,'hits',0,'misses',0,
 'average_ms',case when kind='empty' then null else 20 end,'max_ms',case when kind='empty' then null else 20 end,'private','discard')) from unnest(array['gateway','reads']) lane))$$;
do $$declare t timestamptz:=clock_timestamp()-interval '20 seconds';begin
 perform public.record_gateway_health_v1('ohrcupagdoilkwhecict',pg_temp.gateway_sample(t,'rejected'));
 if exists(select 1 from gateway_health_private.states) then raise exception 'Rejection became outage';end if;
 perform public.record_gateway_health_v1('ohrcupagdoilkwhecict',pg_temp.gateway_sample(t+interval '1 second','failed'));
 perform public.record_gateway_health_v1('ohrcupagdoilkwhecict',pg_temp.gateway_sample(t+interval '2 seconds','empty'));
 perform public.record_gateway_health_v1('ohrcupagdoilkwhecict',pg_temp.gateway_sample(t+interval '3 seconds','unknown'));
 perform public.record_gateway_health_v1('ohrcupagdoilkwhecict',jsonb_build_object('status','unavailable','attempted_at',t+interval '4 seconds','failure','access_denied','private','discard'));
 if exists(select 1 from gateway_health_private.states where recovered_at is not null) then raise exception 'Unknown recovered';end if;
 if public.record_gateway_health_v1('ohrcupagdoilkwhecict',pg_temp.gateway_sample(t,'success')) then raise exception 'Older observation accepted';end if;
 perform public.record_gateway_health_v1('ohrcupagdoilkwhecict',pg_temp.gateway_sample(t+interval '5 seconds','success'));
 if (select count(*) from gateway_health_private.states where recovered_at>last_failed_at)<>3 then raise exception 'Recovery missing';end if;
 if (select observation::text like '%private%' from gateway_health_private.latest) then raise exception 'Raw fields retained';end if;
 begin
  perform public.record_gateway_health_v1('ohrcupagdoilkwhecict',jsonb_set(pg_temp.gateway_sample(t+interval '6 seconds','success'),'{rows,0,count}','-1'));
  raise exception 'Accepted invalid count';
 exception when raise_exception then if sqlerrm='Accepted invalid count' then raise;end if;end;
end$$;
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_health((select workflows#>>'{gateway_health,status}'='ready' from employee_health_snapshot_private.snapshot),'existing cache enriched');
select pg_temp.check_health((select jsonb_array_length(workflows#>'{gateway_health,history}')=3 from employee_health_snapshot_private.snapshot),'failure and recovery retained');
update gateway_health_private.latest set observation=jsonb_set(observation,'{attempted_at}',to_jsonb(attempted_at-interval '10 minutes'));
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_health((select (workflows#>>'{gateway_health,attempted_at}')::timestamptz<now()-interval '3 minutes' from employee_health_snapshot_private.snapshot),'cache does not renew provider age');
rollback;
