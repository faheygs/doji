-- Disable new admission/read routes, retaining all replies and command receipts.
begin;
set local lock_timeout='2s';
update safety_conversation_private.settings set enabled=false where singleton;
commit;
