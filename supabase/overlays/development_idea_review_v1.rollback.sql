-- Retain read implementation; remove only its Dev entry point.
begin;
delete from admin_development_private.routes where name='get_admin_idea_review_v1'
 and target='public.get_admin_idea_review_v1(text,uuid)'::regprocedure;
revoke execute on function public.get_admin_idea_review_v1(text,uuid) from doji_employee;
commit;
