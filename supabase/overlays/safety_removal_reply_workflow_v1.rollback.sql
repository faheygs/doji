-- Stop replies first; retain conversations/history/receipts and restore exact commands.
begin;
set local lock_timeout='2s';
update safety_conversation_private.settings set enabled=false where singleton;
do $$declare r record; begin
 for r in select * from safety_conversation_private.command_rollback loop
  if md5(pg_get_functiondef(r.signature::regprocedure))<>r.installed_hash then raise exception 'Removal command drift'; end if;
  execute r.original_definition;
 end loop;
end$$;
commit;
