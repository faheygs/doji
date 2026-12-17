-- Staging observation correction only; no cleanup command or evidence change.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $$begin
 if not exists(select 1 from employee_health_snapshot_private.settings
  where id and enabled and project_ref='ohrcupagdoilkwhecict') then
  raise exception 'Enabled Staging health cache required';end if;
 if to_regprocedure('report_evidence_private.held(text,text)') is null then
  raise exception 'Report evidence hold contract required';end if;
end$$;
create schema platform_cleanup_holds_private;
revoke all on schema platform_cleanup_holds_private from public,anon,authenticated,service_role;
create table platform_cleanup_holds_private.rollback_definitions(
 signature text primary key, definition text not null, installed_md5 text not null,
 active boolean not null default true
);
alter table platform_cleanup_holds_private.rollback_definitions enable row level security;
revoke all on table platform_cleanup_holds_private.rollback_definitions from public,anon,authenticated,service_role;
do $patch$declare f record; original text; updated text; begin
 for f in select * from (values
  ('platform_progress_private.cleanup_v1()',
   'where m.bucket=p.bucket_id and m.object_path=p.object_path) as held,',
   'where m.bucket=p.bucket_id and m.object_path=p.object_path) or report_evidence_private.held(p.bucket_id,p.object_path) as held,'),
  ('platform_incidents_private.capture_v1(jsonb,timestamp with time zone)',
   'where not exists(select 1 from public.moderation_media_objects m where m.bucket=p.bucket_id and m.object_path=p.object_path);',
   'where not report_evidence_private.held(p.bucket_id,p.object_path) and not exists(select 1 from public.moderation_media_objects m where m.bucket=p.bucket_id and m.object_path=p.object_path);')
 ) p(signature,anchor,replacement) loop
  original:=pg_get_functiondef(f.signature::regprocedure);
  if length(original)-length(replace(original,f.anchor,''))<>length(f.anchor) then
   raise exception 'Monitoring baseline changed: %',f.signature;end if;
  updated:=replace(original,f.anchor,f.replacement);
  execute updated;
  insert into platform_cleanup_holds_private.rollback_definitions(signature,definition,installed_md5)
   values(f.signature,original,md5(pg_get_functiondef(f.signature::regprocedure)));
 end loop;
end$patch$;
commit;
