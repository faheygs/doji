-- Local persona gateway only; hosted employee endpoints remain unchanged.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
insert into admin_development_private.routes(name,target,fields,types,defaults) values
 ('admin_report_conversation_v1','public.admin_report_conversation_v1(uuid,timestamptz,uuid,integer)'::regprocedure,
  array['p_report_id','p_before_at','p_before_id','p_limit'],array['uuid','timestamp with time zone','uuid','integer'],
  '{"p_before_at":null,"p_before_id":null,"p_limit":20}'),
 ('admin_request_report_information_v1','public.admin_request_report_information_v1(uuid,uuid,text,date)'::regprocedure,
  array['p_report_id','p_request_id','p_question','p_follow_up'],array['uuid','uuid','text','date'],'{"p_follow_up":null}'),
 ('admin_escalate_report_workflow_v1','public.admin_escalate_report_workflow_v1(uuid,uuid,text)'::regprocedure,
  array['p_report_id','p_command_id','p_reason'],array['uuid','uuid','text'],'{}');
commit;
