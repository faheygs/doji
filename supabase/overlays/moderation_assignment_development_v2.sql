-- Local Staging persona routes only. Hosted routing remains independently gated.
begin;
insert into admin_development_private.routes(name,target,fields,types,defaults) values
('admin_moderation_assignment_v2','public.admin_moderation_assignment_v2(text,uuid,uuid)'::regprocedure,
 array['p_kind','p_id','p_after'],array['text','uuid','uuid'],'{"p_after":null}'),
('admin_assign_moderation_v2','public.admin_assign_moderation_v2(text,uuid,bigint,text,uuid,uuid,text)'::regprocedure,
 array['p_kind','p_id','p_revision','p_source_version','p_target','p_request_id','p_reason'],
 array['text','uuid','bigint','text','uuid','uuid','text'],'{}'),
('admin_moderation_assignment_history_v2','public.admin_moderation_assignment_history_v2(text,uuid,bigint)'::regprocedure,
 array['p_kind','p_id','p_before'],array['text','uuid','bigint'],'{"p_before":null}');
commit;
