update mobile_workflow_private.settings set enabled=true;
do $$declare batch jsonb; original jsonb; count_before bigint; stamp bigint:=(extract(epoch from clock_timestamp())*1000)::bigint;
 actor uuid:='99100000-0000-4000-8000-000000000011';begin
 select coalesce(sum(count),0) into count_before from mobile_workflow_private.hours;
 batch:=jsonb_build_object('version',2,'id','wf:synthetic-batch-0001','issuedAt',stamp,'platform','ios','limited',false,
 'rows',jsonb_build_array(jsonb_build_object('phase','upload','outcome','request_failed','count',1,'capped',false)),
 'observations',jsonb_build_array(jsonb_build_object('journey','diag:synthetic-journey-0001','sequence',1,'phase','upload','outcome','failed','observedAt',stamp,'elapsedMs',10,'offline',true)));
 original:=batch;
 if public.record_submission_report_v2(actor,batch)<>'disabled' then raise exception 'disabled gate failed';end if;
 update submission_reporting_private.settings set enabled=true;
 if public.record_submission_report_v2(actor,batch)<>'accepted' then raise exception 'accept failed';end if;
 if public.record_submission_report_v2(actor,batch)<>'duplicate' then raise exception 'replay failed';end if;
 if (select sum(count) from mobile_workflow_private.hours)<>count_before+1 then raise exception 'duplicate count';end if;
 if (select recovered_at is not null from submission_reporting_private.history) then raise exception 'invented recovery';end if;
 if public.record_submission_report_v2(actor,jsonb_set(batch,'{id}','"wf:synthetic-limited-0001"'))<>'limited' then raise exception 'rate limit missing';end if;
 update submission_reporting_private.admission set accepted_at=clock_timestamp()-interval '2 minutes';
 batch:=jsonb_set(jsonb_set(batch,'{id}','"wf:synthetic-batch-0002"'),'{observations}',
 jsonb_build_array(jsonb_build_object('journey','diag:synthetic-journey-0001','sequence',2,'phase','upload','outcome','confirmed','observedAt',stamp,'elapsedMs',20,'offline',false)));
 batch:=jsonb_set(batch,'{rows}','[]');
 if public.record_submission_report_v2(actor,batch)<>'accepted' then raise exception 'recovery failed';end if;
 if (select recovered_at is null or jsonb_array_length(events)<>2 from submission_reporting_private.history) then raise exception 'missing recovery history';end if;
 if public.record_submission_report_v2(actor,original)<>'duplicate' then raise exception 'old replay not acknowledged';end if;
 if (select sum(count) from mobile_workflow_private.hours)<>count_before+1 then raise exception 'old replay double counted';end if;
 begin
  perform public.record_submission_report_v2(actor,jsonb_set(batch,'{platform}','null'));
  raise exception 'null platform admitted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.record_submission_report_v2(actor,jsonb_set(batch,'{observations,0,outcome}','null'));
  raise exception 'null outcome admitted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.record_submission_report_v2(actor,jsonb_set(batch,'{limited}','true'));
  raise exception 'changed identical key admitted';
 exception when invalid_parameter_value then null;end;
 begin
  perform public.record_submission_report_v2(actor,batch||'{"private":"forbidden"}');
  raise exception 'private field admitted';
 exception when invalid_parameter_value then null;end;
 if has_function_privilege('authenticated','public.record_submission_report_v2(uuid,jsonb)','execute')
  or has_table_privilege('authenticated','submission_reporting_private.history','select') then raise exception 'member permission leak';end if;
 if public.get_mobile_workflow_counts_v1()->'submission_history'->'rows'->0->>'phase'<>'upload' then raise exception 'read history missing';end if;
end$$;
select 'PASS: disabled/permission boundaries, exact replay, failure and recovery, private-field rejection';
