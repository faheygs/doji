-- Separately approved Staging activation. Deploy/qualify the fixed-project worker
-- and install matching Edge/Vault secret first. Never apply this to production.
begin;
set local lock_timeout='2s';
set local statement_timeout='15s';
do $$begin
 if not exists(select 1 from public.moderation_media_delivery_config where singleton
  and endpoint='https://ohrcupagdoilkwhecict.supabase.co/functions/v1/moderation-media')
 or exists(select 1 from public.moderation_media_delivery_config
  where endpoint<>'https://ohrcupagdoilkwhecict.supabase.co/functions/v1/moderation-media')
 then raise exception 'Exact Staging media binding required';end if;
 if not exists(select 1 from vault.decrypted_secrets where name='moderation_media_dispatch_secret'
   and length(decrypted_secret)>=32) then raise exception 'Staging dispatch secret missing';end if;
 if exists(select 1 from public.moderation_media_objects where phase not in('revoked','restored')
  and id not in('307df9aa-7a53-4136-ba2d-b531c297f947','b4e8060a-c8d5-420d-8890-abc24909c8ea',
   '751438ce-a211-4bf8-9742-c522990beccf','b54ac863-45d0-4e91-8129-4a54d688fdc6'))
 then raise exception 'Unreviewed media jobs require approval before activation';end if;
 if exists(select 1 from storage.buckets where id='moderation-evidence' and public)
 or not exists(select 1 from storage.buckets where id='moderation-evidence' and not public)
 then raise exception 'Private evidence bucket required';end if;
 if exists(select 1 from cron.job where command ilike '%wake_moderation_media_v1%')
 then raise exception 'Review existing recovery job before activation';end if;
end$$;
update public.moderation_media_delivery_config set enabled=true where singleton;
select cron.schedule('staging-moderation-media-recovery','*/5 * * * *','select public.wake_moderation_media_v1();');
select public.wake_moderation_media_v1();
commit;
