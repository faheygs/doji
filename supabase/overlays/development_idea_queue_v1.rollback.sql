begin;
delete from admin_development_private.routes where name='get_admin_idea_queue_v1';
revoke execute on function public.get_admin_idea_queue_v1(text,integer,timestamptz,uuid,text) from doji_employee;
commit;
