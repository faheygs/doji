# Server request and sign-in health — Staging qualification

## Scope and state

Owner approved a project-scoped Logs read token and additive Staging backend
update. PR [#148](https://github.com/faheygs/doji/pull/148) merged as
`b1dbe26f2048654df03dc2b365776b55b14d7de2` on January 1, 2027 UTC, from reviewed
main `7021b31483f1edadab048bebfef3c08ee3d84693`. Hosted verification is recorded
separately below; a source merge does not establish deployment.
Only Supabase project `ohrcupagdoilkwhecict` was changed. No production changes,
native builds, emails, auth-provider changes or member command changes.

The existing `operational-health` function now reads one fixed aggregate query
per ordinary check. The new private database cache enriches the existing employee
snapshot. No new job, provider logging, portal poll or event channel was enabled.
Cloudflare Staging logging was verified persisted at 100% sampling; tracing and
Supabase Auth database audit-copy settings were left unchanged. Worker logs are
not yet imported by this implementation.

## Qualification

- Owned network-disabled database: permission denial, malformed input, duplicate/
  older observations, failure, missing traffic, recovery and retaining rollback.
- Staging preflight and rolled-back SQL rehearsal passed before installation.
  Existing public/Auth/storage/employee/cache functions and policy fingerprints
  remained unchanged after installation.
- Collector tests: exact-project/query egress, default-off/mixed-environment
  rejection, malformed/oversize response, denied access, rate limiting, header/body
  timeouts and uncertain storage results without replay.
- Live collector without its token recorded `configuration` / `unavailable` at
  23:06:45 UTC. After the scoped token was installed, natural collection returned
  `ready` at 23:08:45 UTC. Unrelated Edge secret digests were unchanged.
- Deliberately invalid sign-ins for a nonexistent synthetic address returned
  HTTP 400. The live aggregate classified it as `sign_in/rejected`, not a server
  outage. This exposed case variance in Auth's request-completed message; the fixed
  query now uses case-insensitive matching and a regression assertion.
- The cache also received real aggregate request successes and other-Auth success.
  No real account was signed into, modified or locked by the test.
- UI/parser tests cover unavailable/stale evidence, explicit no-traffic states,
  recovery and preventing another lane's success from hiding unresolved failures.
  A mounted-query integration regression also passes failure → unavailable →
  recovery through the existing summary lifecycle without refresh or remount.
- Signed-in Dev: the overview's Requests & sign-ins link opened the matching
  Backend & cleanup panel. Temporarily substituting an invalid token only for this
  new collector produced `access_denied` at 23:17:45 UTC. The untouched, visible
  panel changed to its access-denied warning through normal reconciliation.
  Restoring the encrypted approved token produced `ready` at 23:19:45 UTC, and
  the same panel returned to its populated table without reload, Refresh, tab
  navigation or remount. All unrelated secret digests were checked unchanged.
- A second synthetic rejection at 23:19:05 UTC appeared automatically in that
  unchanged panel's window ending 23:19:44: Password sign-ins showed one rejected
  request, zero server errors and zero rate limits. Visual inspection confirmed
  the MUI table and surrounding readiness/cleanup content remained intact.

## Limits and remaining gates

Counts cover Supabase gateway requests and Auth completion logs only. They exclude
Worker cache hits, client-side failures and calls that never reach the server.
No latency percentile, per-member trace, full incident archive or failed-sign-in
identity is inferred. The five-minute window has a one-minute ingestion allowance;
late provider logs can be absent. Missing traffic is never an all-clear.

Live service-outage/recovery semantics were tested with isolated fixtures and a
rolled-back Staging rehearsal, not by disrupting real Auth. Collector failure/
recovery and portal no-refresh display were observed live. No real Auth outage
was introduced. The new backend is qualified only for Staging; hosted UI package
qualification remains a separate gate below.

The initial web run had one unrelated password-feedback timing failure; its isolated
rerun passed all 11 tests. The bounded-concurrency full rerun passed 147 files /
761 tests. The subsequently added mounted-query regression passed separately.
Root/web strict types and lint, source size and repository hygiene passed. Collector
integration passed 22 tests. The initial artifact exceeded the unchanged 509 KiB
budget. Grouping the complete eager graph first, then consolidating small employee
adapters, reduces the package to 507.7 KiB total / 162.5 KiB sign-in. Commands remain
outside sign-in preloads; investigation stays separately deferred. Emitted module
initialization passes. No minifier safety assumptions, limits, screens or controls
were removed. Exact-head CI/coverage and hosted acceptance are separate gates.

The complete web regression run passed 148 files / 762 tests. All 12 exact-package
browser checks pass, including request/sign-in failure, unavailable data, stale
readings and recovery through ordinary reconciliation. The accessibility audit
also caught a low-contrast completion-history button on a selected row; it now
inherits that row's text color, preserving MUI behavior and the existing layout.
Collector/egress checks passed 25 tests, isolated SQL/rollback passed, and the
retained connected artifact passed its independent budgets and initialization.

## PR and deployment verification

- GitGuardian incident 46006795 matched the SQL log-query literals `/token` and
  `password`, not a credential. With owner approval, that individual incident was
  classified as a false positive. No scanner rule or repository exclusion changed;
  the rerun and subsequent exact-head check passed.
- The first CI run exposed two test-harness gaps: the exact-package browser test
  was included in the default preview suite, and Node collector checks were not
  counted by Jest's Edge-function execution coverage. The dedicated package test
  remains enabled; a routing-policy assertion and nine collector execution tests
  now protect those boundaries. No coverage thresholds were changed.
- Exact-head [Quality gates 53063638363](https://github.com/faheygs/doji/actions/runs/53063638363)
  passed application, database, web-migration and coverage, including all 17
  independent 90% budgets. Edge-function coverage was 95.03% lines, 94.35%
  statements, 90.48% functions and 92.86% branches.
- All four merged-main gates passed in
  [run 53065341694](https://github.com/faheygs/doji/actions/runs/53065341694).
  The automatic [Staging deployment 53066982828](https://github.com/faheygs/doji/actions/runs/53066982828)
  passed packaging, deployment, release/configuration identity, security-header
  and same-/cross-origin session checks. Public `release.json` matches the merged
  SHA and target `staging`. Deployment `b4042958-0643-4cb0-ae19-b685c62abe2e`
  retains rollback `936781de-ab6c-44f0-9874-a3f90f701475`; its verified receipt is
  retained with the private qualification evidence.
- Hosted employee acceptance: after loading the new release once, the overview
  link opened Requests & sign-ins under Backend & cleanup. It displayed real
  Staging request counts and explicit no-traffic states. Without another reload,
  Refresh, navigation or remount, the source window advanced from 01:09:44 to
  01:11:44 UTC and request counts updated. Live updates returned to connected.
- One invalid sign-in for a fresh nonexistent synthetic address returned HTTP 400
  at 01:13:04 UTC. The same untouched hosted panel's window ending 01:13:44 showed
  Password sign-ins: Rejected requests, 0 successful, 1 rejected, 0 rate limited,
  0 server errors. Other lanes retained their independent results. No account,
  credentials or member data were created or changed; no email was sent.
- Post-deployment read-only verification confirmed existing member/Auth functions
  and policies remained unchanged. Live collector failure/recovery was qualified
  in Dev; service-outage, stale and recovery semantics passed the exact-package
  tests. Hosted acceptance did not disrupt real Auth or inject a service outage.
  Production and native builds were not changed.

## Credential, capacity and rollback

**Doji Staging Health Logs Read** has project-scoped `analytics_logs_read`, no write
permissions, and a seven-day expiry. Staging Edge stores
`STAGING_HEALTH_LOGS_READ_TOKEN`; the recovery copy is Windows-DPAPI encrypted at
`%LOCALAPPDATA%/Doji/staging-health-logs-token.xml`, outside Git. Renewal is a separate
approved access operation. Missing/expired access must show unavailable.

The collector performs one five-second, 16 KiB maximum read and one 1.5-second
private write per existing minute check, with no automatic retry. SQL stores one
observation and at most five latest lane failure/recovery states. Preflight found
a 55,039,667-byte Staging database and 24 connections. No paid resource was added;
review provider log-query capacity and observed volume before broader rollout.

Retained private evidence is under
`%LOCALAPPDATA%/Doji/staging-backend/2026-12-31-server-health`: exact SQL hashes,
preflight, rolled-back rehearsal, installation receipt, configuration-failure and
verification receipts, original collector runtime and qualified candidate.
To roll back with authority: disable only `SERVER_HEALTH_ENABLED`, restore the
captured `operational-health` runtime using its Staging config, and apply
`server_health_v1.rollback.sql`. It detaches the enrichment hook and disables
private capture without deleting observations. Existing member/Auth functions,
roles, history and all unrelated secrets remain intact.
