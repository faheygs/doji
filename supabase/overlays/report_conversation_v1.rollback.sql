-- Retaining disable only: preserve every question, response, receipt and audit.
-- With UI disabled first, this restores existing review behavior, not enforcement.
begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update report_conversation_private.settings set enabled=false where singleton;
commit;
