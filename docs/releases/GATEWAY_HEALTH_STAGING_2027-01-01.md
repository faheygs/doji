# Request speed and gateway health — Staging qualification

January 1, 2027 UTC. Source based on reviewed main `1210400` (PR #149).
Owner approved the Staging-only read token, additive monitor, failure/recovery
checks and Dev verification. No production, native build, member behavior,
logging-volume, notification or paid-service change.

## Connected scope

- Existing Cloudflare logs for `doji-orchestrator-staging`, account
  `04eab92db3126696f42644ede0943a09`: stateless fetch outcomes/wall time and
  `scale_read`/`scale_read_error` duration/cache outcomes. No raw events are read.
- Two fixed five-minute queries, ending one minute before capture; shared five-second
  deadline, 16 KiB per response, at most 32 groups. Unsupported sampling or truncated/
  invalid groups become unavailable. One service-only write, no retry.
- One private latest observation and three latest failure/recovery states. Existing
  authorized employee cache and visible/online minute reconciliation; no new timer.
- Standard MUI overview link and backend table. Service errors, rejections, rate
  limits, missing traffic, outdated data and collection failures remain distinct.

## Access, capacity and rollback

The new **Doji Staging Gateway Health Read** credential has only Individual Workers
Metadata Read-Only for the Staging Worker. It expires January 7, 2027. Staging Edge
holds the token; the Windows DPAPI recovery copy is outside Git. No account-wide,
Worker source/write or production grant. Renewal needs separate authorization.
Existing logs remain at their prior settings; traces and Logpush remain off.
Plan check: 0.18/50 GB ingestion, 0.04/10 GB-month storage, $0 projected overage
for the current December 16–January 15 cycle. Those are allowances, not hard caps.

Private evidence is under `%LOCALAPPDATA%/Doji/staging-backend/2027-01-01-gateway-health`:
preflight, rehearsal, installed hashes, retained SQL inverse, prior function package,
qualified candidate and final snapshot. Baseline database size was 55,113,395 bytes
with 22 connections. Existing function/permission and RLS fingerprints remained
unchanged through rehearsal and installation. The collector keeps its existing
`verify_jwt=false` and exact `x-outbox-secret` authentication; no auth exception was added.
Initial qualification metadata was version 79; an unauthenticated check returned 401.
Only `operational-health` source was deployed. Its other existing source files matched the
captured version except the reviewed collector, body-helper export and egress wiring.

Rollback: disable `GATEWAY_HEALTH_ENABLED`, restore the captured Staging collector,
then apply `gateway_health_v1.rollback.sql` if detaching the monitor is necessary.
The inverse disables its private gate/grant/hook but retains observations/history.
Do not deploy the other functions in the packaged candidate. No production artifact.

## Verification

- Isolated database and Staging transaction rehearsal passed: gate/environment,
  permissions, malformed payloads, older reads, failure, empty/unknown/no-recovery,
  confirmed recovery, stale source time, cache projection and retaining rollback.
- Existing member contracts and policies were fingerprinted before/after. Synthetic
  rehearsal rows rolled back; no member action or outage was induced.
- Dev displayed real aggregate readings: one Worker request at 483 ms and one
  overlapping cached-read miss at 476 ms. These are observations, not performance SLOs.
- Live monitoring-only credential denial appeared in the untouched Dev panel at
  02:03:44 UTC; the last failed observation was 02:04:44. Restoring the valid token
  produced recovery at 02:05:45 and automatically restored measurements/history
  in that same panel. No refresh, navigation or source edit occurred during the drill.
- The completion-health regression fixture now uses deterministic safe usernames;
  random hexadecimal test names could accidentally match the unchanged word filter.
  The full completion/reward fixture and retaining rollback passed afterward.
- Web regression suite: 150 files / 764 tests passed, followed by the three updated
  gateway parser/reconciliation/stale-state tests. Root regression suite: 344 files /
  5,973 tests passed. Root/web typechecks, lint, size/hygiene, monitoring execution
  tests and the existing sidecar/egress regressions passed. The final local
  Staging package is 162.5 KiB sign-in / 508.7 KiB total within unchanged budgets.

## Hosted Staging acceptance

- PR [#150](https://github.com/faheygs/doji/pull/150) merged to main
  `0172577e51561e2243c2866b6c7238f52023c98c`. All four exact-head
  [PR gates](https://github.com/faheygs/doji/actions/runs/53084065639) and
  [main gates](https://github.com/faheygs/doji/actions/runs/53085611326) passed,
  including the 17 independent coverage budgets. Web tests passed 150 files /
  765 cases, 207 browser cases, three Staging browser cases and 13 exact-package cases.
- The [Staging pipeline](https://github.com/faheygs/doji/actions/runs/53087144386)
  deployed only `doji-admin-staging`. Receipt `97bf1069-6d44-4992-abc9-378f0dc2e4a1`
  is verified against that main SHA; package hash
  `a184437f730b92ce456ac82f4f1b4eb9c8dc911eeb2e06dfb9db54bf728bb1b1`.
  SQL, shared Worker and Edge source were not redeployed with the portal.
- Employee-login acceptance loaded the deployed package once, then opened the
  overview's Request speed & gateway link. Real readings showed one Worker request
  at 475 ms and one overlapping cached-read miss at 467 ms; these are not SLOs.
- A temporary invalid monitoring credential produced an actual collection denial
  at **07:53:48 UTC**. The untouched hosted panel automatically showed access denied,
  current health unverified and no recovery observed. Restoring the existing valid
  credential produced recovery at **07:54:45 UTC**: measurements and recovery history
  returned in the same selected panel. No refresh, navigation, source edit or sign-in
  occurred between these states. The overview/detail link was checked again afterward.
- Both token updates verified every unrelated Staging secret setting unchanged.
  Final read-only verification confirmed the existing function/grant and RLS policy
  fingerprints unchanged, collection ready and the same failure/recovery timestamps.
  The valid credential is restored; no member outage or consequential member action
  was induced. This live check proves collector recovery, not a gateway outage drill.
- Service-failure, unavailable, stale and recovery states also passed the exact
  compiled-package browser test without navigation, with accessibility and desktop
  layout checks. The new panel fits narrow widths; the existing phone-width shell
  overflow remains outside this change. No new native build or production change.

## Limits and remaining release gates

Worker wall time may include background work, not device/network latency. Cached
reads overlap Worker requests. No traffic, rejected-only traffic or collection
recovery does not prove app recovery. Window-end failure times mean observed in
that aggregate window, not exact event timestamps. History retains only the latest
episode per lane, not a complete incident archive. No command-phase breakdown,
percentiles, agreed slow-request threshold, independent gateway probe or alerting.

Dev and hosted Staging qualification are complete for this bounded monitoring scope.
Token renewal, broader monitoring coverage and any production promotion retain their
separate approval and qualification gates. Production promotion is not authorized.
