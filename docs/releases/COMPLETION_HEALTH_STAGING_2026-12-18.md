# Completion and reward health — Staging

## Scope

Owner-approved monitoring only, on reviewed main `f9d13fc` plus this change.
Installed in `ohrcupagdoilkwhecict`; production, member commands, reward calculations,
balances, notifications and native/build settings are unchanged. The owner subsequently
approved web-only packaging and hosted Staging verification. No native builds or
production deployment are included.

`platform_completion_health_v1` adds a private, default-off snapshot insert hook.
The approved Staging installation enables it through the existing collector.
It samples up to 100 completed/late participation records in the latest occurrence,
plus one overflow sentinel, using existing occurrence/status indexes. Exact receipt
and ledger probes use a non-unique `(user_id, ref_id)` index. Each ledger probe stops
after two rows: enough to detect duplication without scanning an account history.
The existing 1.5-second collector deadline remains unchanged. No new timer, route,
provider, member trigger, event or command is introduced.

## What is verified

- Server completion status and timestamp consistency, independent of media retention.
- Economy-v2 completion receipt versus ledger amount/reason and duplicate entries.
- Paid versus ordinary allowed reward amounts, without recalculating speed bands.
- Missing receipts need investigation, not automatic compensation. Current banned/demo
  eligibility cannot prove historical eligibility and is explicitly unverified.
- Same-occurrence failure/recovery timestamps; an unknown or capped read cannot confirm
  recovery. New occurrences do not inherit a previous occurrence's recovery.
- Earlier/inactive policies and changed reward function definitions stay unverified.

This is not all-time reconciliation, attempt failure rate, exact speed-band eligibility,
first-place/social/level/badge rewards, XP correctness, balance reconciliation or phone
delivery. Deleted accounts are absent from the current sample. Coverage remains explicit.

## Qualification

The network-disabled local database suite passed the monitor tests and the existing
economy timing/all-kinds/disabled-policy/retention/replay regression unchanged.
The rolled-back Staging rehearsal passed permissions, normal completion, missing and
duplicate rewards, inconsistent amount, paid completion, invalid timestamp, disabled
policy, function drift, failed/timed-out read, stale source, recovery and the 100-row cap.
Every synthetic fixture and simulated error was rolled back before installation.
Member/reward/employee function definitions and grants and existing RLS policies matched
preflight fingerprints after installation. Retaining rollback passed in rehearsal.

The ordinary collector produced a live reading at 2026-12-18 04:47:44 UTC:
2 confirmed completions, 2 matched awards, 30 completion Sparks, no inconsistencies.
A read-only execution check took 10.747 ms with no dirtied or written buffers on this
small Staging sample; this is not production-scale load qualification. Preflight found
about 53 MB database storage and 24 active connections during initial inspection.

Dev runs the maintained checkout on port 4313, not the older retained
`portal-development` checkout. After employee sign-in, overview-to-detail navigation
showed 2 server-confirmed completions, 2 matched rewards and 30 completion Sparks.
The untouched Backend & cleanup panel advanced its source timestamp from
2026-12-17 22:42:44 to 22:43:44 America/Denver, without reload, navigation or manual
Refresh. The matching summary timestamp advanced too; counts remained consistent.
This verifies live automatic read reconciliation, not an injected live reward failure.
Mounted-component tests cover failure, stale and recovery updates; the cached summary
lifecycle tests cover failed-read recovery and foreground/offline reconciliation.
All eight focused tests passed again after live verification. Hosted frontend and exact-head
PR checks remain separate gates. The initial full web run had timeouts in unrelated
screens under default concurrency; the full rerun with two workers passed all 139 files
and 734 tests. Root and web type checks and lint, tooling type checks, source-size,
repository hygiene and whitespace checks passed. The approved Staging web packages
passed existing byte budgets (167.7 KiB sign-in, 508.6 KiB total). All 11 exact-package
browser tests passed, including completion failure, stale source and recovery without
reload, accessibility, denied access and existing workflow regressions. Temporary
packages were removed by the test harness. Hosted acceptance is recorded below.

The first PR run passed application, database and coverage but caught a transient
contrast reading on an existing grid tooltip during its entrance animation. The
table scan now dismisses incidental hover content and separately tests the native
menu tooltip after its transition in both themes. All five focused table tests
passed locally; no theme, product behavior or accessibility rule was changed.

Private preflight/source hashes, rehearsal, installation, rollback and live cache receipts:
`%LOCALAPPDATA%/Temp/doji-completion-health-20261218`. These contain no credentials.

## Hosted acceptance

PR [#132](https://github.com/faheygs/doji/pull/132) merged as
`27c3bf80e233829d3b36df9f31f8f716c6bec8ca`. Application, coverage, database and
web-migration passed on the exact PR head and on
[main](https://github.com/faheygs/doji/actions/runs/50239017134).
The [Staging pipeline](https://github.com/faheygs/doji/actions/runs/50240876536)
packaged that source and passed deployment verification on attempt 2.

Attempt 1 uploaded successfully and passed cloud configuration/source checks, but
its immediate public release-identity check failed. Subsequent read-only checks
passed exact release identity, entrypoint, security headers, packaged runtime
configuration and same/cross-origin session boundaries. The initial response was
not retained, so propagation is not a proven cause. Both deployment receipts and
the exact package are retained with the private qualification evidence; the retry
used the identical package hash. Original rollback deployment:
`4cb77f3d-084f-47b7-97d6-dbf0e8b6793a`.

The existing signed-in hosted employee session restored after loading the new
version. Overview-to-detail navigation showed 2 server-confirmed completions,
2 matching rewards and 30 completion Sparks. The untouched Backend & cleanup
panel and summary advanced from 23:36:44 to 23:37:44 America/Denver on December 17,
without reload, navigation or manual Refresh. Browser inspection reported no
errors or warnings. No live reward failures were introduced: failure/stale/recovery
verification remains the isolated database, rolled-back Staging and exact-package
browser evidence above. Member contracts and permissions matched preflight again.
This completes the scoped Staging acceptance, not production qualification or
coverage of the excluded reward types.

## Recovery

Use the reviewed retaining `platform_completion_health_v1.rollback.sql` only in the
approved environment. It disables the monitor, detaches its hook and removes its added
lookup index. It retains monitoring observations, completions, receipts, awards and
balances. Old cached readings expire normally and disappear on the next capture.
Re-enablement requires a new source/contract check; never replay the installer over
retained schema. No native build or member deployment is necessary.
