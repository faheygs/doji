-- Retain groups, membership and audit receipts. Remove only the v2 entry and validation relaxation.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $rollback$
declare signature text:='portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)';
 definition text:=pg_get_functiondef(signature::regprocedure);
 current_reason text:=$old$(length(btrim(args->>'reason'))>1000 or (args->>'action' not in ('create-group','replace-members') and length(btrim(args->>'reason'))<10))$old$;
 branch text:=$old$elsif p_name='employee_access_directory_v2' then result:=portal_identity_private.employee_access_directory_v2(p_args);
  $old$;
begin
 if position(current_reason in definition)=0 or position(branch in definition)=0 then raise exception 'Employee access rollback drift';end if;
 definition:=replace(definition,current_reason,$new$length(btrim(args->>'reason')) not between 10 and 1000$new$);
 definition:=replace(definition,$old$,'employee_access_directory_v2')$old$,')');
 definition:=replace(definition,branch,'');
 execute definition;
end$rollback$;
drop function portal_identity_private.employee_access_directory_v2(jsonb);
commit;
