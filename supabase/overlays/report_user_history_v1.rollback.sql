-- Retaining rollback: disable admission and remove only the new Dev route/grant.
-- All reports, decisions, appeals, references and audit history remain unchanged.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update report_history_private.settings set enabled=false where singleton;
delete from admin_development_private.routes where name='admin_report_user_history_v1'
 and target='public.admin_report_user_history_v1(uuid,text,timestamptz,uuid,integer)'::regprocedure;
revoke execute on function public.admin_report_user_history_v1(uuid,text,timestamptz,uuid,integer) from doji_employee;
commit;
