# Cleanup explanations and incident tracking — Staging

## Scope and installation

Owner approved Dev connected to Staging only, including failure/recovery tests.
Reviewed source base: `281e5a0ba8aa039b7e79856e7ff7198b808e7770`.
`platform_incidents_v1.sql` was qualified and installed disabled, then enabled in
`ohrcupagdoilkwhecict`. Existing public, identity, storage and progress function/grant
fingerprints were checked before and after. No member contracts, deletion rules,
queues, schedules, worker deployments, emails or production settings changed.

The existing serialized health capture supplies the extension; no new timer,
provider integration or browser polling. Five independent signals retain incidents.
Readiness/read failures require three consecutive observations; explicit cleanup
failures open immediately. Missing/stale evidence and deferred attempts never
confirm recovery. Changed occurrences are superseded, not recovered. A bounded
open-first history read returns up to 25 rows without deleting older history.

Cleanup shows the latest recorded stage/outcome, evidence holds and known claim or
retry eligibility. Pending items without a recorded blocking reason remain explicitly
unknown. These observations are not proof that every cleanup attempt was captured,
an exhaustive storage inventory, phone delivery, or a scheduled retry guarantee.

## Verification

- Isolated database tests: gates, permissions, source isolation, independent incidents,
  admission streaks, stale/replay fencing, deferred-versus-recovered, supersession,
  bounded claim/retry reads, protected evidence and retaining rollback passed.
- Live Staging rehearsal ran synthetic failure/recovery and fault-injection checks
  entirely inside a rolled-back transaction. No synthetic incidents or queue items
  from that rehearsal were committed.
- Live enabled capture returned ready details, zero unresolved incidents and a
  deferred cleanup receipt. Employee-login Dev displayed the actual two queued media
  items: one protected for review and one awaiting worker checks; no failed incident
  was fabricated from the deferred attempt.
- The open Dev Incidents tab advanced its source time from 14:47:44 to 14:48:44
  Mountain without refresh or navigation; the selected tab remained unchanged.
- Exact packaged Staging browser suite: ten tests passed, including automatic
  failure → unavailable → stale → recovery, permission denial, accessibility and
  preserving the selected tab. Five package tests passed, including byte stability
  across release IDs and emitted-module initialization.
- Shared MUI dependency grouping keeps the unchanged limits: 167.7 KiB sign-in,
  507.4 KiB total against 180/509 KiB caps. The retained production entry's grouping
  is unchanged. Full web check (730 tests), root typecheck, lint, size and hygiene passed.

The real Dev tab is `http://127.0.0.1:4313/#/administration/health`. Its source files
were selectively updated only after matching the reviewed base.

## Hosted Staging closeout

PR [#127](https://github.com/faheygs/doji/pull/127) merged as
`6282358fdaa99a74b8f2154ea18867fbe1c0c31b` after all four exact-head gates passed.
Main run `50170520199` passed application, coverage, database and web-migration.
Its first web attempt hit an existing permission-test request-count race at
`employee-connected.spec.ts:174`: the trace's twelfth request was
`get_admin_staff_event_channels_v1`, not restricted queue data. Only the failed
web job was rerun; all gates passed without source, assertion or timeout changes.
The all-request counter remains a test-stability follow-up, not a permission bypass.

Automatic Staging run `50175211480` passed plan, package, deploy and postchecks.
Receipt `4cb77f3d-084f-47b7-97d6-dbf0e8b6793a` targets only
`doji-admin-staging`, with verified package SHA-256
`ed7d90f6a7a945a3404bf2dec19d5dc81f803ba35094578fba9b12db53b917f4`.
The previous deployment `ff516c4b-c5f8-4b81-b8ea-ee798d31e7a5` remains the
frontend rollback. No database reinstall was needed for this frontend deployment.

Signed-in Chrome acceptance at `https://admin-staging.dojipro.com` confirmed:

- Overview links open the new cleanup and incident details.
- Actual cleanup shows two queued media items: one protected for review, one
  awaiting worker checks, and no deleted accounts. The last attempt was deferred
  at 15:42:15 Mountain; it was not mislabeled failed or completed.
- Review protection and the missing exact pending-item reason are stated explicitly.
- Readiness/cleanup history correctly shows zero recorded incidents; existing
  independent/platform monitor history remains present with distinct recovered
  versus changed-issue outcomes. No synthetic incident was inserted for presentation.
- The open Incidents tab advanced from 15:42:44 to 15:43:44 Mountain without
  refresh or navigation, retaining the selected tab. Returning to cleanup showed
  that same fresh observation. No browser console errors were returned.

Failure/stale/recovery admission remains verified by the isolated database,
rolled-back Staging rehearsal and exact-package browser tests described above;
no live outage or committed synthetic incident was created during hosted acceptance.
Unclassified cleanup reasons remain a coverage gap, not an inferred diagnosis.
Deletion rules, member behavior and email delivery were unchanged.
Production still served `9bf78fe16ef5ed8b30233a9b27675bcde5c6341c`, with the same
public configuration SHA-256
`e12918c33ed8624665d12837066b6866aa8d6bb1fc320ca5764683ccd8f13702`
before and after this deployment. No production deployment ran.

## Recovery and evidence

### Report-evidence hold correction

The owner separately approved the monitoring-only correction after closeout PR #128
merged as `9bc3f155b23b202c3e27629f0aae2f0574a7591e`. Its PR/main gates passed.
Read-only Staging inspection found both queued media objects protected by report
evidence; only one also had a moderation hold. The original monitoring read counted
only moderation holds, incorrectly leaving the other item awaiting checks.

`platform_cleanup_holds_v1.sql` was installed in Staging at
`2026-12-17T23:31:46.551Z` after isolated and rolled-back Staging qualification.
It changes only `platform_progress_private.cleanup_v1()` and
`platform_incidents_private.capture_v1(jsonb,timestamptz)`: classify the union of
existing hold types and exclude report-held media from claim-expiry suggestions.
No worker, member command, deletion rule, evidence record or permission changed.

Regressions cover report-only/moderation-only/overlapping holds, missing originals,
pending work, active/expired claims, bounded counts, caller denials, hold-read failure
and recovery, and exact definition rollback. Existing member, employee, storage and
evidence-function/grant fingerprints and RLS policies remain unchanged. The Staging
rehearsal rolled back all synthetic records; no test queue entries were retained.
Other unclassified worker deferrals remain a separate coverage gap.

The untouched employee-login Dev cleanup tab advanced from the pre-install
16:31:44 Mountain observation to 16:32:45 and changed from one protected/one pending
to **two protected, zero awaiting checks, zero waiting**, without refresh or
navigation. Its missing-reason message disappeared. A subsequent ordinary reload
restored the employee session and the same corrected counts. No UI source or
deployment was needed. The normal 23:33:44 UTC Staging snapshot independently
confirmed those counts and a null media retry time. Existing React styling warnings
remain; historical Vite reload errors did not recur on the fresh page load.

Root typecheck, lint, size and hygiene passed. Focused cleanup-explanation,
Platform Health progress and progress-data web tests passed (three files, seven tests).
The full root Jest run passed all 329 suites and 5,815 tests; existing React test
warnings remain. This was not a new coverage-budget run.
PR #128's main gates passed and its
documentation-only Staging pipeline skipped package/deploy. The correction merged
through PR #129 as `abe5dbcdc686ae699d71b7c55537ad19f1771350` after exact-head run
`50185524923` passed application, coverage, database and web-migration.

Hosted employee acceptance confirmed **two protected, zero awaiting checks, zero
waiting**. Without page refresh or navigation, the source observation advanced from
16:41:44 to 16:42:44 Mountain and a newly recorded deferred attempt appeared; the
evidence remained protected and cleanup was not mislabeled completed. A normal
reload after merge restored the employee session, overview-to-cleanup navigation,
connected live updates and the same counts at the 16:57:44 observation. No browser
console errors were returned. The installed monitoring and unchanged existing
contract/RLS fingerprints were reverified independently.

Main run `50187884838` passed application, database and coverage on its first
attempt. Its browser job failed a pre-existing preview-table tooltip contrast check
at `mock-table-height.spec.ts:99`: Axe measured a dark foreground while the retained
trace specified white text with an active opacity transition. That suggests a
transition-timing issue, not a proven permanent contrast fix. Only the failed browser
job was rerun, without changing source, assertions, budgets or timeouts. Its original
artifact is retained under `main-web-failure` in the private evidence directory.
The unchanged retry passed; all four main gates are green on attempt two. The
tooltip transition remains a test-stability follow-up, not a corrected UI defect.

Staging run `50192258620` succeeded. Packaging and deployment were skipped because
no frontend/runtime source changed; the separately approved monitoring correction
was already installed. Hosted Staging retains frontend `6282358` and consumes the
corrected monitoring contract. The public production release was unchanged at
`9bf78fe16ef5ed8b30233a9b27675bcde5c6341c` before and after verification.

Private pinned preflight, validation, installation and verification receipts are in
`C:\Users\gfahe\AppData\Local\Temp\doji-cleanup-holds-20261217`.
The paired `platform_cleanup_holds_v1.rollback.sql` restores the two saved definitions
only when their installed hashes still match; it retains all queue/evidence/history
data. No production changes or notifications were made.

### Original incident integration

`platform_incidents_v1.rollback.sql` disables capture and drops only the new hook;
all incident/history tables remain. Existing progress/health capture continues.
An older frontend ignores the additive field; no member rollback is required.

Private pinned receipts and retaining SQL are stored outside source at
`C:\Users\gfahe\AppData\Local\Temp\doji-platform-incidents-20261217`:
`preflight.json`, `validated.json`, `installed.json`, `verification.json`, and
`retaining-rollback.sql`. Source, fixture and runner hashes bind installation to the
successful rehearsal. Provider responses and credentials are not committed.
The verified hosted deployment receipt is retained in `hosted-release/deployment.json`
under that same private evidence directory.
