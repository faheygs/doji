begin;
create function pg_temp.check_investigation(v boolean,label text) returns text language plpgsql as $$begin
 if v is distinct from true then raise exception 'FAIL: %',label;end if;return 'PASS: '||label;end$$;
select pg_temp.check_investigation(not public.record_request_investigation_v1('ohrcupagdoilkwhecict','{}'),'default off');
update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict';
update request_investigation_private.settings set enabled=true;
select pg_temp.check_investigation(not public.record_request_investigation_v1('other','{}'),'mixed environment denied');
select pg_temp.check_investigation(not exists(select 1 from pg_roles r where r.rolname in ('anon','authenticated','doji_employee','doji_employee_application','doji_business')
 and (has_schema_privilege(r.rolname,'request_investigation_private','usage') or has_function_privilege(r.rolname,'public.record_request_investigation_v1(text,jsonb)','execute'))),'private permission boundary');
select pg_temp.check_investigation(not has_table_privilege('service_role','request_investigation_private.latest','select'),'no direct service read');
create function pg_temp.investigation_sample(t timestamptz,outcome text,operation text default 'feed') returns jsonb language sql as $$
 select jsonb_build_object('status','ready','attempted_at',t,'window_start',t-interval '6 minutes','window_end',t-interval '1 minute',
 'rows',case when outcome='empty' then '[]'::jsonb else jsonb_build_array(jsonb_build_object('kind','reads','operation',operation,'count',1,
 'successes',case when outcome in ('success','slow') then 1 else 0 end,'errors',case when outcome='failed' then 1 else 0 end,
 'unknown',case when outcome='unknown' then 1 else 0 end,'rejected',case when outcome='rejected' then 1 else 0 end,'throttled',0,'relay_delays',0,
 'total_ms',case when outcome in ('failed','slow') then 6000 else 20 end,'max_ms',case when outcome in ('failed','slow') then 6000 else 20 end,
 'backend_max_ms',null,'wake_max_ms',null,'stages',case when outcome='failed' then '[{"stage":"origin_fetch","count":1}]'::jsonb else '[]'::jsonb end,
 'private','discard')) end)$$;
do $$declare t timestamptz:=clock_timestamp()-interval '90 seconds';bad jsonb;begin
 perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',pg_temp.investigation_sample(t,'rejected'));
 if exists(select 1 from request_investigation_private.states) then raise exception 'Rejection became outage';end if;
 perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',pg_temp.investigation_sample(t+interval '1 second','failed'));
 perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',pg_temp.investigation_sample(t+interval '2 seconds','empty'));
 perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',pg_temp.investigation_sample(t+interval '3 seconds','unknown'));
 perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',pg_temp.investigation_sample(t+interval '4 seconds','success','profile'));
 perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',jsonb_build_object('status','unavailable','attempted_at',t+interval '5 seconds','failure','access_denied'));
 if exists(select 1 from request_investigation_private.states where recovered_at is not null) then raise exception 'False recovery';end if;
 if public.record_request_investigation_v1('ohrcupagdoilkwhecict',pg_temp.investigation_sample(t,'success')) then raise exception 'Older observation accepted';end if;
 perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',pg_temp.investigation_sample(t+interval '6 seconds','slow'));
 if (select count(*) from request_investigation_private.states where recovered_at is null)<>1 then raise exception 'Slow incident must remain open';end if;
 perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',pg_temp.investigation_sample(t+interval '7 seconds','success'));
 if (select count(*) from request_investigation_private.states where recovered_at>last_failed_at)<>3 then raise exception 'Recovery missing';end if;
 if (select observation::text like '%private%' from request_investigation_private.latest) then raise exception 'Raw fields retained';end if;
 foreach bad in array array[
  jsonb_set(pg_temp.investigation_sample(t+interval '8 seconds','success'),'{rows,0,count}','-1'),
  pg_temp.investigation_sample(t+interval '8 seconds','success','private-name'),
  jsonb_set(pg_temp.investigation_sample(t+interval '8 seconds','failed'),'{rows,0,stages}','[]'),
  pg_temp.investigation_sample(t-interval '1 hour','success')
 ] loop
  begin perform public.record_request_investigation_v1('ohrcupagdoilkwhecict',bad);raise exception 'Accepted invalid input';
  exception when raise_exception then if sqlerrm='Accepted invalid input' then raise;end if;end;
 end loop;
end$$;
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_investigation((select workflows#>>'{request_investigation,status}'='ready' from employee_health_snapshot_private.snapshot),'existing cache enriched');
select pg_temp.check_investigation((select jsonb_array_length(workflows#>'{request_investigation,history}')=3 from employee_health_snapshot_private.snapshot),'history retained');
update request_investigation_private.latest set observation=jsonb_set(observation,'{attempted_at}',to_jsonb(attempted_at-interval '10 minutes'));
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_investigation((select (workflows#>>'{request_investigation,attempted_at}')::timestamptz<now()-interval '3 minutes' from employee_health_snapshot_private.snapshot),'cache does not renew source age');
rollback;
