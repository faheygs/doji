-- Local persona gateway only. Hosted routing needs its own qualification.
begin;
insert into admin_development_private.routes(name,target,fields,types,defaults) values
('admin_safety_assignment_v1','public.admin_safety_assignment_v1(uuid,uuid)'::regprocedure,
array['p_id','p_after'],array['uuid','uuid'],'{"p_after":null}');
commit;
