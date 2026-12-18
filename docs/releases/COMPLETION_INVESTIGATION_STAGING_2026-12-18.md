# Completion and reward investigation — Staging

## Scope and ownership

Approved for Dev and hosted Staging only. Extends the installed completion-health
monitor; no member commands, reward calculations/corrections, permissions, jobs,
notifications, native builds or production changes. Hosted frontend acceptance
passed after the protected PR and Staging-only deployment.

`platform_completion_investigation_v1.sql` and `.reader.sql` are additive private
monitoring overlays. The same 100-record sample supplies fixed completion/account
IDs, completion time, receipt amount, exact ledger reference and at most two ledger
entries. No names, contact information, content, tokens or provider errors enter
the projection. The existing employee Operations/MFA read and revocable local
persona bridge remain authoritative; browser reads do not scan member tables.

Per-completion incidents retain first/last failure and confirmed recovery evidence.
Repeated observations do not create duplicates; recurrence after recovery creates
a new incident. Changed Dojis, missing records, unsupported policy, capped samples,
stale/replayed or failed reads cannot establish recovery. Existing incidents are
not backfilled from aggregate counts. The cached view returns at most 25 unresolved
and recent incidents with explicit truncation; older evidence remains retained.

## Qualification

- Isolated network-disabled database tests cover exact evidence, distinct missing
  receipt/ledger, mismatches, duplicates, invalid time, recurrence, recovery,
  unknown/stale/capped observations, permissions and retaining rollback.
- Prior completion-monitor regressions also run against the extended reader,
  including the 101-row overflow sentinel and unchanged economy command tests.
- Guarded Staging preflight, rolled-back synthetic rehearsal and installation
  passed. Existing member/reward/employee functions, grants and RLS fingerprints
  remained unchanged. Synthetic failures and reward edits were rolled back, not
  introduced into live member data.
- The rehearsal read on the current small sample took 7.809 ms with zero dirtied
  buffers. This is not a production-load benchmark. The existing capture deadline,
  index probes and sample/payload bounds remain in place.
- Installed only in `ohrcupagdoilkwhecict`. The normal collector returned the new
  evidence at 2026-12-18 15:55:44 UTC. Signed-in Dev showed two matched completions,
  30 completion Sparks, zero affected records and empty retained history.
- Live Dev reconciled an outdated 09:05:44 Mountain reading to 09:10:44 without
  Refresh or navigation. Affected records and history remained usable. No live
  failures were manufactured by changing member rewards.
- All 11 intercepted Chromium checks passed against the compiled local candidate,
  including selected-record retention through failure/stale/recovery, permission
  boundaries, narrow layouts and accessibility. The new heading-order finding was
  fixed. Emitted-module initialization passed. These are synthetic browser checks,
  not hosted acceptance or approval of the release package.
- Root typecheck/lint and source-size/hygiene checks passed, as did separate web
  typecheck/lint. The focused 28-test run passed, including the existing report
  test that timed out in the earlier concurrent full-suite run.
- The final committed-source sequential web run passed all 739 tests across 141
  files without increasing timeouts. Read-only Staging verification at 16:29:44 UTC
  confirmed both completion and investigation evidence remain available.

## Web package qualification

The first candidate exceeded the unchanged 509 KiB limit at 510.22 KiB. Staging
now groups dependencies already used by the initial entry, with their recursive
dependencies, instead of splitting them by an entry-sharing threshold. Route-only
controls and investigation views stay deferred. The retained connected-mode build
settings are unchanged. This uses Rolldown's documented `$initial` grouping tag.

The normal release packager now passes at 508.8 KiB total and 163.0 KiB sign-in
(limits remain 509/180 KiB). It also passes emitted-module initialization; artifact
checks explicitly reject investigation content in the initial chunks. The earlier
rejected candidate was used only for intercepted UI diagnostics and was removed.
PR [#134](https://github.com/faheygs/doji/pull/134) merged as
`5007d4437128290af53cbd0a24fb68a8159a6d9b`. All four exact-head PR and main gates
passed, including the 17 independent coverage budgets.

The separately approved build-only exclusion preserves the retained connected
entry's exact disabled completion result and omits the new investigation property.
Its artifact checks now reject the Staging parser as well as investigation panels;
the retained package passes at 499.3 KiB total and 173.9 KiB sign-in. Focused parser,
projection and UI tests passed, including an explicit connected-mode regression.
This does not deploy or enable anything in production.

## Hosted Staging

[Staging run 50344881893](https://github.com/faheygs/doji/actions/runs/50344881893)
deployed that exact source and package. The initial upload completed, but its
immediate entrypoint check failed. Inspection retained the first receipt and
confirmed the public release and entrypoint matched before retrying only the
failed deployment job. Attempt 2 passed every release/security/session check;
deployment `06db0949-7020-4613-997b-a951481ff18f` is verified. The pre-change rollback
deployment is `3f2f5238-8a67-4ac8-9ffb-6571f4584fd8`; the retry's previous deployment
is already the same new package, not the pre-change rollback target.

Signed-in hosted Backend & cleanup shows two confirmed completions, two matched
rewards and 30 completion Sparks, with zero affected records and no failures
recorded since investigation capture began. This is real Staging cache data,
not fixture substitution; live reward failures were not manufactured.
The completion source time advanced from 10:07:45 to 10:08:45 Mountain on December
18 without Refresh or navigation; both investigation accordions remained open.
No browser errors were recorded. Failure/stale/recovery and populated incident
details were verified in the isolated database and intercepted package tests,
not by changing hosted member rewards.

Private source-hashed receipts and retaining inverse:
`C:\Users\gfahe\AppData\Local\Temp\doji-completion-investigation-20261218`.
The guarded qualifier refuses installation over an existing schema or changed
preflight/source fingerprints. Those artifacts contain no credentials and stay
outside Git. Do not replay the original completion-health installer.

## Rollback and limits

The paired inverse checks the installed reader definition, restores the captured
reader, disables investigation and removes only its snapshot hook. It retains
incident evidence and every member/reward record. Existing cached observations
age out; consumers must not relabel stale readings as healthy.

Only latest-Doji completion Sparks consistency is covered. Exact speed-band
eligibility, bonuses, XP, failed submission attempts and later rechecks of older
occurrences remain outside scope. No automatic repair or compensation exists.
