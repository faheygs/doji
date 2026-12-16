-- Staging-only qualification. Preserve receipts before enforcing final decisions.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
create schema idea_terminal_private;
revoke all on schema idea_terminal_private from public,anon,authenticated,service_role,doji_employee;
create table idea_terminal_private.rollback (
 signature text primary key, original_definition text not null, installed_hash text not null
);
alter table idea_terminal_private.rollback enable row level security;
revoke all on idea_terminal_private.rollback from public,anon,authenticated,service_role,doji_employee;
do $patch$
declare sig text; original text; marker text; replacement text; expected text;
begin
 foreach sig in array array['public.admin_editorial_command_v1(text,text,uuid,text,jsonb,text,text)',
 'public.admin_idea_review_state_v1(uuid)'] loop
  original:=pg_get_functiondef(sig::regprocedure);
  if sig like '%editorial_command%' then
   expected:='4340712fe4c662d075fdf68003e1c7af';
   marker:='    if s.user_id is null then raise exception ''The submitting account is no longer available''; end if;';
   replacement:=$guard$    if s.status<>'pending' or p_action not in ('approved','rejected') then
      raise exception using errcode='22023',message='This submission has a final decision or the action is not supported';
    end if;
    perform 1 from staff_workflow_private.settings where singleton and enabled for share;
    if not found then raise exception using errcode='55000',message='Staff ownership is not enabled'; end if;
    perform 1 from staff_workflow_private.ownership
      where kind='suggestion' and case_id=p_id and assigned_to=uid for share;
    if not found then raise exception using errcode='42501',message='The assigned reviewer must decide this submission'; end if;
$guard$||marker;
  else
   expected:='3b268625767a1421a433a3d8891ac312';
   marker:=$old$     when s.status='approved' then '["rejected","pending"]'::jsonb
     when s.status='rejected' then '["approved","pending"]'::jsonb else '[]'::jsonb end);$old$;
   replacement:=$new$     else '[]'::jsonb end);$new$;
  end if;
  if md5(original)<>expected or cardinality(string_to_array(original,marker))<>2 then
   raise exception 'Unexpected submitted Doji definition'; end if;
  execute replace(original,marker,replacement);
  insert into idea_terminal_private.rollback values(sig,original,md5(pg_get_functiondef(sig::regprocedure)));
 end loop;
end$patch$;
commit;
