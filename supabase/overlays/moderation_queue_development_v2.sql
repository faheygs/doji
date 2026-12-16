begin;
insert into admin_development_private.routes(name,target,fields,types,defaults) values
('admin_moderation_queue_v2','public.admin_moderation_queue_v2(jsonb)'::regprocedure,array['p_query'],array['jsonb'],'{}'),
('admin_moderation_overview_v2','public.admin_moderation_overview_v2(text)'::regprocedure,array['p_queue'],array['text'],'{}');
commit;
