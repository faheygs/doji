-- Disable new writes; retain ownership, attribution, reasons and exact receipts.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update moderation_assignment_private.settings set enabled=false where singleton;
do $$declare r record;begin
 for r in select * from moderation_assignment_private.rollback loop
  if md5(pg_get_functiondef(r.signature::regprocedure))<>r.installed_hash then raise exception 'Assignment rollback baseline changed';end if;
  execute r.definition;
 end loop;
end$$;
commit;
