-- Retains all records, attribution and receipts. Restores only exact qualified functions.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
do $$declare r record; begin
 for r in select * from idea_terminal_private.rollback order by signature loop
  if md5(pg_get_functiondef(r.signature::regprocedure))<>r.installed_hash then
   raise exception 'Submitted Doji rollback blocked by definition drift'; end if;
  execute r.original_definition;
 end loop;
end$$;
commit;
