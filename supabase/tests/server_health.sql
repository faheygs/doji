begin;
create function pg_temp.check_health(v boolean,label text) returns text language plpgsql as $$begin
 if v is distinct from true then raise exception 'FAIL: %',label;end if;return 'PASS: '||label;end$$;
select pg_temp.check_health(not public.record_server_health_v1('ohrcupagdoilkwhecict','{}'),'default off');
update employee_health_snapshot_private.settings set enabled=true,project_ref='ohrcupagdoilkwhecict';
update server_health_private.settings set enabled=true;
select pg_temp.check_health(not public.record_server_health_v1('other','{}'),'wrong project denied');
select pg_temp.check_health(not exists(select 1 from pg_roles r where r.rolname in ('anon','authenticated','doji_employee','doji_employee_application','doji_business')
 and (has_schema_privilege(r.rolname,'server_health_private','usage') or has_function_privilege(r.rolname,'public.record_server_health_v1(text,jsonb)','execute'))),'no member or employee write access');
select pg_temp.check_health(not has_table_privilege('service_role','server_health_private.latest','select'),'no direct service read');
create function pg_temp.server_sample(t timestamptz,kind text) returns jsonb language sql as $$
 select jsonb_build_object('status','ready','attempted_at',t,'window_start',t-interval '6 minutes','window_end',t-interval '1 minute',
 'rows',case when kind='empty' then '[]'::jsonb else jsonb_build_array(jsonb_build_object('lane','sign_in','outcome',kind,'count',1,'last_at',t-interval '2 minutes','private','discard')) end)$$;
do $$declare t timestamptz:=clock_timestamp()-interval '20 seconds';begin
 perform public.record_server_health_v1('ohrcupagdoilkwhecict',pg_temp.server_sample(t,'rejected'));
 if exists(select 1 from server_health_private.states) then raise exception 'Ordinary rejection became outage';end if;
 perform public.record_server_health_v1('ohrcupagdoilkwhecict',pg_temp.server_sample(t+interval '1 second','failed'));
 if not exists(select 1 from server_health_private.states where lane='sign_in' and recovered_at is null) then raise exception 'Failure missing';end if;
 perform public.record_server_health_v1('ohrcupagdoilkwhecict',pg_temp.server_sample(t+interval '2 seconds','empty'));
 perform public.record_server_health_v1('ohrcupagdoilkwhecict',pg_temp.server_sample(t+interval '3 seconds','unknown'));
 perform public.record_server_health_v1('ohrcupagdoilkwhecict',jsonb_build_object('status','unavailable','attempted_at',t+interval '4 seconds','failure','access_denied','phase','headers','private','discard'));
 if exists(select 1 from server_health_private.states where recovered_at is not null) then raise exception 'Unknown recovered';end if;
 if public.record_server_health_v1('ohrcupagdoilkwhecict',pg_temp.server_sample(t,'success')) then raise exception 'Older observation accepted';end if;
 perform public.record_server_health_v1('ohrcupagdoilkwhecict',pg_temp.server_sample(t+interval '5 seconds','success'));
 if not exists(select 1 from server_health_private.states where recovered_at>last_failed_at) then raise exception 'Recovery missing';end if;
 if (select observation::text like '%private%' from server_health_private.latest) then raise exception 'Raw fields retained';end if;
 begin
  perform public.record_server_health_v1('ohrcupagdoilkwhecict',pg_temp.server_sample(t+interval '6 seconds','secret'));
  raise exception 'Accepted invalid outcome';
 exception when raise_exception then if sqlerrm='Accepted invalid outcome' then raise;end if;end;
end$$;
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_health((select workflows#>>'{server_health,status}'='ready' from employee_health_snapshot_private.snapshot),'existing cache includes observations');
select pg_temp.check_health((select jsonb_array_length(workflows#>'{server_health,history}')=1 from employee_health_snapshot_private.snapshot),'failure/recovery history projected');
update server_health_private.latest set attempted_at=attempted_at-interval '10 minutes',observation=jsonb_set(observation,'{attempted_at}',to_jsonb(attempted_at-interval '10 minutes'));
select public.capture_employee_health_snapshot_v1('ohrcupagdoilkwhecict',jsonb_build_object('healthy',true,'checked_at',clock_timestamp()));
select pg_temp.check_health((select (workflows#>>'{server_health,attempted_at}')::timestamptz<now()-interval '3 minutes' from employee_health_snapshot_private.snapshot),'fresh cache cannot renew stale provider time');
rollback;
