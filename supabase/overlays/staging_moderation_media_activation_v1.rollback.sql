-- Stop dispatch/recovery without restoring removed content or deleting evidence.
-- Separately set MODERATION_MEDIA_ENABLED=false in this same Staging project.
begin;
do $$begin
 if not exists(select 1 from public.moderation_media_delivery_config where singleton
 and endpoint='https://ohrcupagdoilkwhecict.supabase.co/functions/v1/moderation-media')
 then raise exception 'Exact Staging media binding required';end if;
end$$;
update public.moderation_media_delivery_config set enabled=false where singleton;
select cron.unschedule(jobid) from cron.job where jobname='staging-moderation-media-recovery'
 and command='select public.wake_moderation_media_v1();';
commit;
