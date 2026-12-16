-- Retaining rollback: v1 remains available; no records, reasons or identities are removed.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update report_history_private.settings set context_enabled=false where singleton;
delete from admin_development_private.routes where name='admin_report_user_history_v2'
 and target='public.admin_report_user_history_v2(uuid,text,timestamptz,uuid,integer)'::regprocedure;
revoke execute on function public.admin_report_user_history_v2(uuid,text,timestamptz,uuid,integer) from doji_employee;
commit;
