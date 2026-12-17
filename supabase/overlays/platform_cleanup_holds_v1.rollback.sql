-- Restore only the two monitoring definitions; retain all evidence and incidents.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $$declare f record; begin
 for f in select * from platform_cleanup_holds_private.rollback_definitions where active loop
  if md5(pg_get_functiondef(f.signature::regprocedure))<>f.installed_md5 then
   raise exception 'Monitoring changed after installation: %',f.signature;end if;
  execute f.definition;
 end loop;
 update platform_cleanup_holds_private.rollback_definitions set active=false where active;
end$$;
commit;
