-- Employee-only validation change. Preserve atomic authorization, history and retries.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $upgrade$
declare signature text:='portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)';
 definition text:=pg_get_functiondef(signature::regprocedure);
 old_reason text:=$old$(length(btrim(args->>'reason'))>1000 or (args->>'action' not in ('create-group','replace-members') and length(btrim(args->>'reason'))<10))$old$;
 old_message text:=$old$Employee, reason and request ID required$old$;
 audit_signature text:='portal_identity_private.employee_access_replace_v1(uuid,jsonb)';
 audit_definition text:=pg_get_functiondef(audit_signature::regprocedure);
 old_audit text:=$old$'employee',target.id::text,p_input->>'reason',p_input->>'requestId'$old$;
begin
 if position(old_reason in definition)=0 or position(old_message in definition)=0 then
  raise exception 'Employee access direct-save definition drift';end if;
 definition:=replace(definition,old_reason,$new$length(btrim(args->>'reason'))>1000$new$);
 definition:=replace(definition,old_message,'Invalid employee access change');
 if position(old_audit in audit_definition)=0 then raise exception 'Employee access audit definition drift';end if;
 -- The shared audit table represents an absent reason as NULL, never invented text.
 audit_definition:=replace(audit_definition,old_audit,$new$'employee',target.id::text,nullif(p_input->>'reason',''),p_input->>'requestId'$new$);
 execute definition;
 execute audit_definition;
end$upgrade$;
commit;
