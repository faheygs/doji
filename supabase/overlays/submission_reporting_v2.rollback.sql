begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
update submission_reporting_private.settings set enabled=false where id;
do $$declare previous text;begin
 select previous_read into strict previous from submission_reporting_private.settings where id;
 execute previous;
end$$;
-- Retain private diagnostic evidence and replay fences; no member data is rolled back.
commit;
