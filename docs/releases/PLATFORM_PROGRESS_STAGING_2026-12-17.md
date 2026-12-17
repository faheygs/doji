# Staging Doji readiness and cleanup progress

## Scope and state

Owner approved Staging installation and Dev qualification on December 17, 2026.
PR #125 merged as `870eb1022dc8baf8d8607f234d9ee4acc0097333` after exact-head checks.
The frontend is qualified in employee-login Dev and hosted Staging.
No production, member command, lifecycle timing, evidence-hold, notification or
provider changes are included. No new service, secret, paid resource or timer.

`doji_readiness_v1` and `platform_progress_v1` were installed disabled, then their
private monitoring gates enabled in Staging `ohrcupagdoilkwhecict`. The existing
one-minute collector now enriches its cache insert; existing authorized employee
reads expose it. No Edge or Worker deployment was needed.

## Measurement boundaries

- Latest and next stored occurrence: schedule/window, bounded poll choices and
  live poll availability, with explicit all-member/selected-member audience.
- Cleanup: oldest 100 media and account-deletion rows, plus an overflow sentinel;
  separate pending checks, leases/retries and retained evidence/accounts.
- Source age expires after three minutes. Disabled, failed and malformed readings
  are not zero or healthy. Historical completion times are not freshness times.
- Configuration checks do not prove phone delivery, participation, successful
  submissions or rewards. Queue samples are not a complete storage inventory or
  permission to delete. A missing next occurrence requires schedule inspection.

## Qualification

The network-isolated database harness replayed migrations and exact prerequisites,
then tested empty/bounded queues, holds, claims, retry timing, readiness defects,
recovery, stale cache, direct-access denial and retaining rollback. Existing
member/employee function definitions, grants and policies remained unchanged.

The exact SQL also passed a rolled-back Staging rehearsal. A transaction-local
synthetic probe failure produced unavailable for that source, recovery restored
readings, and an aged cache produced stale. Those failure mutations were never
committed. Existing queued objects were not claimed or deleted by monitoring.

All 725 web tests and nine packaged-browser checks passed. Browser coverage includes
automatic failure → stale → recovery while the Backend & cleanup view stays open,
permission changes and accessibility checks. The packaged Staging artifact passed
entrypoint initialization and unchanged byte budgets (165.6 KiB sign-in,
508.4 KiB total gzip). The retained connected package also passed its unchanged
budgets; the new panels/parser are excluded from that production entry. Root/web
typechecking, lint, source-size and hygiene checks passed. Default highly parallel web execution timed out in unrelated
existing tests; the full two-worker run passed without weakening assertions.

Live employee-login Dev showed fresh Staging readings: one protected media item,
one awaiting worker checks, no account-cleanup backlog, and a live Doji with no next
occurrence. Final verification after loading the corrected module showed the Doji
closed and the next day's occurrence scheduled by the existing lifecycle. Monitoring
did not perform those actions. These are point-in-time observations, not durable totals.
Source timestamps advanced in the open Dev view without refresh or navigation.
The existing deferred cleanup receipt remains visible; this monitoring change does
not claim to repair the pending cleanup item or create another scheduled Doji.

## Hosted acceptance

All four PR jobs passed in run `50144580397`; all four main jobs passed in
`50147515140`. Staging run `50150219010` built the exact merged package. Its first
upload succeeded as `e9ef3330-7e1e-40e7-87f0-30aca684193f`, but the immediate
release-identity assertion failed. A subsequent public read still returned the
previous source before later reads returned `870eb10`; no assertion was bypassed.
Independent read-only verification passed release identity, 27 published asset
hashes, security headers and same-/cross-origin session denials. `robots.txt` has
Cloudflare-managed additions with the packaged disallow retained; it is not a
byte-identical asset and was recorded separately.

After inspection, only the failed Staging deploy job was retried with the identical
package. It completed all verification stages and produced verified deployment
`ff516c4b-c5f8-4b81-b8ea-ee798d31e7a5`, unchanged configuration hash and package hash
`917e35a317ff41661d472a96277e4f33e12126cd0036281d68be09dbd3eea89c`.
The failed first receipt remains retained, not rewritten as success.

The existing hosted employee session restored after loading the release. Backend
& cleanup displayed the latest closed Doji, next scheduled occurrence, two queued
media items (one awaiting checks, one protected) and no queued deleted accounts.
The source time advanced from 13:31:44 to 13:32:45 Mountain without refreshing or
navigating. The overview's Doji readiness detail action opened the correct panel.
Historical deferred work stayed visible rather than being labelled completed.
These are point-in-time observations; monitoring did not delete or repair items.
Failure/stale/recovery qualification remains the isolated database, rolled-back
Staging and exact packaged-browser checks above, not a live hosted outage drill.
No backend reinstall, member action, provider-setting change or production release
was performed during hosted rollout.

## Recovery and evidence

Private receipts, published-package verification, exact SQL hashes, original-contract fingerprints and retaining
rollback are in the operator's OS temporary evidence directory
`doji-platform-progress-v2-20261217`. It is not a deployment input in Git.
`qualify-platform-health-staging.mts verify` reads the cache without changing it.
Do not replay install: it requires absent schemas and exact preflight state.

Rollback uses `platform_progress_v1.rollback.sql` followed by the separately
installed readiness inverse. It disables probes, removes the cache hook and
retains observations, indexes and member data. Cached observations naturally expire;
the previous frontend remains compatible. The pre-feature Pages rollback is
`02d9c82a-540a-4f3e-9f96-c992e90985ac`; the retry receipt's immediate predecessor
contains the same new source, so use the pre-feature baseline for a feature rollback.
Production promotion remains unapproved and requires separate qualification.
