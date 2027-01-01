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

## Remaining release gates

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
The employee-login Dev server is running; its expired session requires sign-in for
the final live UI check. No further backend installation was performed for UI work.

Source is not merged and the hosted portal is not deployed. Packaging is qualified;
exact-head PR checks and separately approved hosted verification remain. Root types
and source-size checks passed. Dev live acceptance and packaged synthetic tests
are separate from the remaining PR and hosted-release gates. No business source
or member behavior was changed.
