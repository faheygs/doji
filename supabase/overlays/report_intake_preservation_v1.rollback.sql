-- Disable only this projection/capture. Preserve all captured original complaints.
begin;
set local lock_timeout='2s';
update report_intake_private.settings set enabled=false where singleton;
commit;
