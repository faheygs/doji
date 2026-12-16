-- Preserve every issued reference and sequence high-water mark. No source record is changed.
begin;
set local lock_timeout='2s';
update portal_reference_private.settings set enabled=false where singleton;
alter table public.reports disable trigger portal_record_reference;
alter table public.moderation_appeals disable trigger portal_record_reference;
alter table public.challenge_suggestions disable trigger portal_record_reference;
alter table business_private.applications disable trigger portal_record_reference;
alter table public.safety_removal_cases disable trigger portal_record_reference;
alter table business_private.privacy_cases disable trigger portal_record_reference;
commit;
