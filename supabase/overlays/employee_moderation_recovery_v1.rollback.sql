-- Disable admission without discarding private intents, decisions or receipts.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update portal_identity_private.moderation_recovery_settings set enabled=false where singleton;
commit;
