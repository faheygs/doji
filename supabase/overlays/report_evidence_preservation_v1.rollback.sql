-- Retaining rollback: stop new capture and presentation. NEVER remove existing
-- holds/fences merely because admission is disabled; that would destroy evidence.
begin;
set local lock_timeout='2s';
update report_evidence_private.settings set capture_enabled=false,presentation_enabled=false;
commit;
