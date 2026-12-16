-- Restore the original fail-closed calculation; retain cases, history and all media evidence.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
do $$declare saved report_evidence_private.rollback_definitions%rowtype; item record;begin
 for item in select * from (values
  ('public.admin_safety_removal_command_v1(uuid,bigint,uuid,jsonb)','ce9b73f45b2becc6c89e9a4edcac1bd0'),
  ('public.report_media_revocation_complete_v1(uuid)','7d5634971f77daf779cc26f349495fcb')
 ) s(signature,hash) loop
  select * into strict saved from report_evidence_private.rollback_definitions where signature=item.signature;
  if md5(pg_get_functiondef(saved.signature::regprocedure)) is distinct from saved.installed_md5
   or md5(saved.definition)<>item.hash then raise exception 'Completion rollback baseline changed';end if;
  execute saved.definition;
 end loop;
end$$;
commit;
