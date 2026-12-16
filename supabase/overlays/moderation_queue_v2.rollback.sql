begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update moderation_queue_private.settings set enabled=false where singleton;
commit;
