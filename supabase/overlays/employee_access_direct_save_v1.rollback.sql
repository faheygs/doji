-- Restore the previous UI first. Retain all role, membership and audit records.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $rollback$
declare signature text:='portal_identity_private.employee_access_rpc_v1(text,text,text,text,boolean,text,jsonb)';
 definition text:=pg_get_functiondef(signature::regprocedure);
 current_reason text:=$old$length(btrim(args->>'reason'))>1000$old$;
 current_message text:=$old$Invalid employee access change$old$;
 audit_signature text:='portal_identity_private.employee_access_replace_v1(uuid,jsonb)';
 audit_definition text:=pg_get_functiondef(audit_signature::regprocedure);
 current_audit text:=$old$'employee',target.id::text,nullif(p_input->>'reason',''),p_input->>'requestId'$old$;
begin
 if position(current_reason in definition)=0 or position(current_message in definition)=0 then
  raise exception 'Employee access direct-save rollback drift';end if;
 definition:=replace(definition,current_reason,$new$(length(btrim(args->>'reason'))>1000 or (args->>'action' not in ('create-group','replace-members') and length(btrim(args->>'reason'))<10))$new$);
 definition:=replace(definition,current_message,'Employee, reason and request ID required');
 if position(current_audit in audit_definition)=0 then raise exception 'Employee access audit rollback drift';end if;
 audit_definition:=replace(audit_definition,current_audit,$new$'employee',target.id::text,p_input->>'reason',p_input->>'requestId'$new$);
 execute definition;
 execute audit_definition;
end$rollback$;
commit;
