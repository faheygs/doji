-- Staging-only route, using the existing revocable developer/persona boundary.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
insert into admin_development_private.routes(name,target,fields,types,defaults) values
 ('admin_report_user_history_v2','public.admin_report_user_history_v2(uuid,text,timestamptz,uuid,integer)'::regprocedure,
 array['p_report_id','p_kind','p_before_at','p_before_id','p_limit'],
 array['uuid','text','timestamp with time zone','uuid','integer'],
 '{"p_kind":"report","p_before_at":null,"p_before_id":null,"p_limit":20}');
commit;
