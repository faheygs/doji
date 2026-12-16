-- Staging's existing private gateway; never exposes the public receipt commands.
begin;
insert into admin_development_private.routes(name,target,fields,types,defaults)
 values('get_admin_safety_conversation_v1','public.get_admin_safety_conversation_v1(uuid)'::regprocedure,
 array['p_id'],array['uuid'],'{}');
commit;
