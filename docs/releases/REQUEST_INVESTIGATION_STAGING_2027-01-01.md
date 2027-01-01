# Slow and failed request investigation — Staging

January 1, 2027 UTC. Prepared from reviewed main `5e7d67e` after PR #151.
Owner approved the monitoring-only Staging installation and Dev verification.
No production, member behavior, logging-volume, notifications or native changes.

## Scope and limits

Existing Cloudflare Worker logs expose routed read outcomes/durations and forwarded
command outcomes, backend duration and realtime-wake duration. Four fixed queries
separate successful and failed reads/commands: grouping on fields missing from
success records was verified to omit those records. This correction preserves both.
Only allowlisted operations, stages, numeric counts and timings survive projection.
No member identifiers, raw messages, content, URLs or credentials are retained.

Each existing minute check permits four parallel queries with a shared five-second
deadline, 64 KiB each, 32 groups plus an overflow sentinel. One service-only write
has a 1.5-second deadline and no retry. One latest observation and a finite set of
latest operation/issue episodes bound storage; employee history returns at most 25.
Source age expires after three minutes. Existing authorized summary reconciliation
updates the MUI panel; there is no additional portal timer or event channel.

Slow means a measured maximum of at least 1,500 ms, a review threshold rather than
an outage SLO. Rejections, rate limits and server failures stay distinct. A committed
command with fallback realtime wake is not a failed write. Separate phase maxima
may describe different requests; backend duration includes transport/body time.
Only later measured success for the same operation confirms recovery. Missing,
empty, rejected-only or unknown observations do not. Collection recovery is separate.
Early admission failures without these log metrics and phone/network delays are
outside coverage; this is not full request tracing or a complete incident archive.

## Installation and rollback

Only `operational-health` was deployed to `ohrcupagdoilkwhecict`. Its existing
authentication and member repair response are unchanged. No Worker was deployed.
Deployed metadata is version 85, active, with retained `verify_jwt=false`;
the unauthenticated endpoint check returned 401 before any collector work.
The new independent Edge secret aliases the already approved Worker-scoped token;
its permissions and January 7, 2027 expiry are unchanged. Capacity review remains
the existing gateway-monitor qualification; no new ingestion or paid resource.

Private preflight, source hashes, SQL rehearsal, installed receipt, prior Edge
source and candidate are retained under
`%LOCALAPPDATA%/Doji/staging-backend/2027-01-01-request-investigation`.
Baseline database size: 55,350,963 bytes, 20 connections. Existing functions/grants
and RLS policy fingerprints matched before and after the additive installation.
Rollback disables `REQUEST_INVESTIGATION_ENABLED`, restores the retained Staging
Edge package, then applies `request_investigation_v1.rollback.sql` if detaching
the cache hook is needed. It retains observations/history; deploy no other handler.

## Verification

- Isolated database and Staging transaction rehearsals passed gate, authorization,
  malformed/old observations, failure, missing/empty traffic, same-operation recovery,
  stale source time, cache projection and retaining rollback. Fixtures rolled back.
- Collector and packaging regressions passed, including bounded body cancellation,
  exact provider query scope, no retries and unchanged member-response behavior.
- A bounded retained-log check found 689 successful feed-preview reads and one
  6,000 ms `origin_fetch` failure. This verifies available evidence, not its root
  cause or current health. It was not backfilled into live history.
- The live monitor recorded missing configuration at 08:48:45 UTC; last failure
  08:49:44. Connecting the existing read grant produced recovery at 08:50:45 and
  a real feed-preview read at 682 ms. No member failure or write was induced.
- The same signed-in Dev panel displayed configuration failure, then recovered
  readings/history without refresh, navigation or source changes between those
  states. The expanded history stayed open. Operation inspection displayed the
  real count/timing, and visual layout was checked. This is collection recovery,
  not a claim that a live member outage was induced or repaired.
- Root regression passed 344 suites / 5,973 tests. Root/web strict typechecking,
  lint, source-size and repository-hygiene checks passed. Final read-only Staging
  verification retained the same recovery timestamp and unchanged existing
  function/grant and RLS fingerprints. No-traffic later remained explicit rather
  than being described as service recovery.
- The web packaging blocker was resolved with standard Rolldown output
  minification alongside the existing three Terser passes, Staging mode only.
  No unsafe/property-mangling option, browser-target change, feature removal,
  import-boundary change or budget increase was needed. The exact local package
  passed at 507.5 KiB total / 161.4 KiB sign-in (509 / 180 KiB limits).
- All 13 exact-package browser checks passed with intercepted synthetic requests:
  investigation failure, unavailable/stale readings, recovery, retained expansion,
  no document reload, responsive layout and accessibility; existing health,
  access, retry and anonymous/unauthorized boundaries also passed. This is not
  hosted acceptance. The retained connected entry passed its unchanged budgets
  and excludes the new Staging panel/parser. Both emitted-module startup checks
  passed. No production package was deployed.
- Final bounded web regression rerun passed all 152 files / 767 tests. Web
  typecheck/lint, root lint/size/hygiene and all 39 packaging/collector cases passed.
  Release builds for two different commit-directory names produced identical
  asset bytes and passed the packaged browser suite again. Final private artifact:
  `web-candidate-v4`; the identical intermediate package and temporary analysis/
  browser outputs were removed. Rollback evidence remains retained.

## Administration UI qualification

Administration UI closeout simplifies the overview to Access & groups and Platform
health. Counts describe the returned, at-most-100 employee directory, not total
headcount; failed and paused reads do not become empty results. Destination cards
follow current permissions. Existing request evidence is surfaced on the health
overview without an additional read or monitor. The shared connected workspace uses
a MUI temporary navigation drawer below the medium breakpoint, with Escape/focus
return and link-close behavior; desktop navigation remains permanent/collapsible.
The final UI package is 507.8 KiB total / 161.4 KiB sign-in. All 15 exact-package
browser checks passed, including whole-page widths 320–1920 px, bounded counts,
read failure/retry, permission boundaries and existing failure/recovery history.
The 39 collector/packaging checks passed again with commit-independent asset bytes.
Instrumented collector/contract execution covers failure classification, deadlines,
late reads and uncertain writes; its nine cases pass with 100% line coverage.
The existing business submission regression now waits for the confirmed pending
state before asserting its request count; five repeated instrumented runs passed.
Employee-login Dev verification displayed the real Staging directory counts and
both destinations. Group cards and their existing member-transfer screen loaded
without permission or membership edits. Request history remained expanded while
the observation window advanced without refresh. No further backend installation
was performed for UI work.

PR #152 merged as `3900dfa` after application, database, web-migration, coverage
and GitGuardian passed on exact head `b44ba43`. The corrected full run passed
5,982 root tests, 845 browser tests and all 17 independent coverage budgets.
Main run `53167825458` passed all four gates. No business workflow or member
behavior was changed.

## Hosted Staging closeout

Staging workflow `53169588129` completed successfully on attempt 2, serving exact
source `3900dfadaf704dfba43b4184148f1e6fd2de2f80`. Its verified deployment is
`5bd24157-f59f-461b-8985-6d489eedf898` on `doji-admin-staging` only.

Attempt 1 uploaded successfully but failed its immediate release-identity read.
Inspection confirmed the expected source was subsequently live; package hashes,
entrypoint, security headers, exact runtime configuration and anonymous same-origin
401 / cross-origin 403 session checks passed before retrying only the failed job
with the unchanged artifact. The initial read failure's cause remains unproven.
No check was bypassed or relaxed. Both receipts and the exact hosted package are
retained in the private qualification directory. The original rollback deployment
is `97bf1069-6d44-4992-abc9-378f0dc2e4a1`; the retry's immediate predecessor contains
the same new source, not the prior release.

Signed-in employee verification at `admin-staging.dojipro.com` confirmed:

- The overview's two destinations, bounded 5 active / 0 pending / 2 disabled
  employee counts, employee search, group cards and member-transfer page. No roles,
  memberships or employee data were changed.
- The health overview link opened the request investigation. A real feed-preview
  observation showed one successful request at 617 ms with inspectable details.
- Expanded history separated a slow-request episode from collection failure.
  The former recovered at 16:47:44 UTC with one successful request, slowest 308 ms;
  collection recovery was at 12:55:44 UTC. These are observed history, not induced
  member failures or a claim that every request is covered.
- The same open panel's window advanced from 17:03:45 to 17:05:44 UTC without
  refresh or navigation; operation details and history remained expanded. No
  browser console errors were returned. Failure/stale/recovery and permission
  paths also passed the exact-package synthetic tests; no new hosted outage was
  induced for this UI closeout.

Administration UI and the approved investigation are qualified in Dev and hosted
Staging. No further monitoring features, backend installations, native builds,
emails or production changes were added by this closeout. Production remains
separately gated, including backend parity and renewal of the expiring read grants.
