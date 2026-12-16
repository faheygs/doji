-- Staging-qualified reply lifecycle. Original commands and receipts are retained.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create table safety_conversation_private.command_rollback (
 signature text primary key, original_definition text not null, installed_hash text not null
);
alter table safety_conversation_private.command_rollback enable row level security;
revoke all on safety_conversation_private.command_rollback from public,anon,authenticated,service_role,doji_employee;

create function safety_conversation_private.require_staff_action(c public.safety_removal_cases, action text)
returns void language plpgsql security definer set search_path='' as $$begin
 if not exists(select 1 from safety_conversation_private.settings where singleton and enabled) then return; end if;
 if action='claim' then
  if c.assigned_to is not null then raise exception using errcode='22023',message='This request already has an owner'; end if;
 else
  if c.assigned_to is distinct from auth.uid() then
   raise exception using errcode='42501',message='The assigned reviewer must perform this action'; end if;
 end if;
 if c.state='needs_information' then
  raise exception using errcode='22023',message='Await the requester response before continuing ordinary review'; end if;
 if action in ('needs_information','removed','not_actionable') and c.state<>'reviewing' then
  raise exception using errcode='22023',message='Start review before deciding'; end if;
end$$;
revoke all on function safety_conversation_private.require_staff_action(public.safety_removal_cases,text)
 from public,anon,authenticated,service_role,doji_employee;

do $patch$
declare sig text; original text; marker text; replacement text; expected text;
begin
 foreach sig in array array['public.admin_safety_removal_command_v1(uuid,bigint,uuid,jsonb)',
 'public.admin_create_safety_report_v1(uuid,bigint,uuid,jsonb)'] loop
  original:=pg_get_functiondef(sig::regprocedure);
  if sig like '%admin_safety_removal_command%' then
   expected:='6e28bc2450367c539a48a8ec485a6a0c';
   marker:='if c.closed_at is not null and action<>''reopen'' then';
   replacement:='perform safety_conversation_private.require_staff_action(c,action);'||chr(10)||' '||marker;
  else
   expected:='de3e621534fa9d5d851bddf43eda60f1';
   marker:='if c.report_id is not null then';
   replacement:='perform safety_conversation_private.require_staff_action(c,''create_report'');'||chr(10)||' '||marker;
  end if;
  if md5(original)<>expected or position(marker in original)=0 then raise exception 'Unexpected removal command definition'; end if;
  execute replace(original,marker,replacement);
  insert into safety_conversation_private.command_rollback values(sig,original,md5(pg_get_functiondef(sig::regprocedure)));
 end loop;
end$patch$;
commit;
