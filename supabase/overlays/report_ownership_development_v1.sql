-- Exact Dev-only routes; no hosted employee route or member gateway changes.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
insert into admin_development_private.routes(name,target,fields,types,defaults) values
 ('admin_report_assignment_v1','public.admin_report_assignment_v1(uuid,uuid)'::regprocedure,
  array['p_report_id','p_after'],array['uuid','uuid'],'{"p_after":null}'),
 ('admin_assign_report_v1','public.admin_assign_report_v1(uuid,uuid,uuid,uuid,timestamptz,text)'::regprocedure,
  array['p_report_id','p_command_id','p_target','p_expected_owner','p_expected_updated_at','p_reason'],
  array['uuid','uuid','uuid','uuid','timestamp with time zone','text'],'{}');
commit;
