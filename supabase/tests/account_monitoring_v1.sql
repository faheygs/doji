begin;
update account_monitoring_private.settings set enabled=true;
update submission_reporting_private.settings set enabled=true;
update mobile_workflow_private.settings set enabled=true;
do $$declare actor uuid:='00000000-0000-4000-8000-000000a11001'; at bigint:=floor(extract(epoch from clock_timestamp())*1000);
 payload jsonb; event jsonb; result jsonb; original text;
begin
 if has_function_privilege('authenticated','public.record_submission_report_v2(uuid,jsonb)','execute') or
 has_schema_privilege('authenticated','account_monitoring_private','usage') or
 has_schema_privilege('anon','account_monitoring_private','usage') then raise exception 'Unsafe grants';end if;
 event:=jsonb_build_object('journey','diag:account-regression-123','sequence',1,'phase','profile_save',
 'outcome','unconfirmed','observedAt',at-2,'elapsedMs',12,'offline',true);
 payload:=jsonb_build_object('version',2,'id','wf:account-regression-123','issuedAt',at,'platform','ios','rows','[]'::jsonb,
 'observations',jsonb_build_array(event||jsonb_build_object('outcome','failed'),
 event||jsonb_build_object('sequence',2,'observedAt',at-1),
 event||jsonb_build_object('sequence',3,'outcome','confirmed','observedAt',at)), 'limited',false);
 if public.record_submission_report_v2(actor,payload)<>'accepted' or public.record_submission_report_v2(actor,payload)<>'duplicate'
 then raise exception 'Capture or identical retry failed';end if;
 result:=public.get_mobile_workflow_counts_v1();
 if not exists(select 1 from jsonb_array_elements(result->'account_history'->'rows') r where r->>'journey'='diag:account-regression-123'
 and r->'events'->2->>'outcome'='confirmed') then raise exception 'Missing account recovery';end if;
 if exists(select 1 from jsonb_array_elements(result->'submission_history'->'rows') r where r->>'journey'='diag:account-regression-123')
 then raise exception 'Mixed submission history';end if;
 begin
  perform public.record_submission_report_v2(actor,jsonb_set(payload,'{observations,0,email}','"synthetic@example.test"'));
  raise exception 'Private field admitted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.record_submission_report_v2('00000000-0000-4000-8000-000000a11002',
   jsonb_set(payload||'{"id":"wf:mixed-operation-123"}','{observations,1,phase}','"sign_in"'));
  raise exception 'Mixed diagnostic operations admitted';
 exception when invalid_parameter_value then null;end;
 update account_monitoring_private.settings set enabled=false;
 begin
  perform public.record_submission_report_v2(actor,payload||'{"id":"wf:disabled-test-123"}');
  raise exception 'Disabled capture admitted';
 exception when invalid_parameter_value then null;end;
 if account_monitoring_private.read_v1()->>'enabled'<>'false' then raise exception 'Disable failed';end if;
end$$;
rollback;
