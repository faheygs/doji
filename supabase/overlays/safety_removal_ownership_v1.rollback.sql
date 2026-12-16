-- Keep assignments, escalation, audit, receipts and requester history intact.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
update safety_ownership_private.settings set enabled=false where singleton;
do $$declare r record;begin
 for r in select * from safety_ownership_private.rollback loop
  if md5(pg_get_functiondef(r.signature::regprocedure))<>r.installed_hash then raise exception 'Removal rollback refused: function drift';end if;
  execute r.definition;
 end loop;
end$$;
revoke execute on function public.admin_safety_assignment_v1(uuid,uuid) from doji_employee;
commit;
