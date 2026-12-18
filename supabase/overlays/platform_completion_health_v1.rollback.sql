-- Retains measurements and every completion, reward and balance. No member command changes.
begin;
set local lock_timeout='250ms';
update platform_completion_private.settings set enabled=false;
drop trigger if exists zzz_platform_completion_enrich on employee_health_snapshot_private.snapshot;
drop index if exists public.platform_completion_ledger_ref_idx;
commit;
