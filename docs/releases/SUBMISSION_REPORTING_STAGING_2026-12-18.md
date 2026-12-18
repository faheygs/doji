# Submission reporting — Staging qualification

Scope: approved reporting correction and authorized failure/recovery history.
No production deployment, native application builds, reward corrections,
member command changes, emails or push sends. The owner subsequently approved
web-only PR checks and a hosted Staging build. PR #136 is merged and hosted
Staging is deployed; the separate installed mobile binaries remain unchanged.

## Installed boundaries

- Staging project `ohrcupagdoilkwhecict` only: private v2 diagnostic overlay and
  independent `mobile-workflow-report` package; strict v1 remains supported.
- Employee runtime changes are limited to the reporting read/projection modules.
  Captured entry, identity, access, recovery and moderation modules are unchanged.
  Installed employee package SHA-256:
  `a4e929ecf4f1e810902015b907c16ad688f8eeed0cdb71e5ab261fe9dad68a13`.
  The final counts-only extraction changed just `mobile-workflow-read.mts` from
  the preceding captured package; deployed readback matched exactly. Member
  function/permission fingerprints and retained failure/recovery reads passed again.
- Dev uses the existing employee-login setup against Staging. Mobile Dev reporting
  is explicitly opted in; installed binaries and production remain unchanged.

## Qualification and limits

Local network-disabled SQL checks and the Staging transaction rehearsal covered
authorization, bounded input, duplicate/key-reuse protection, rate admission,
failure/recovery order and a retaining rollback. Before/after member-function and
policy fingerprints matched. Initial database size was 53,966,515 bytes, below
the reviewed 250 MiB installation guard. No capacity tier change was needed.

The original missing iPhone batch cannot be recovered. Regressions reproduce
legacy drain-before-acknowledgement loss and the fifteen-minute expiry/throttle
gap; they do not establish which path caused the historical missing batch.
New reporting retains an immutable batch for identical diagnostic retry, never
replays a member command, and clears across account changes. The owner approved
a Staging-only persistent outbox after the missing recovery was observed: at most
32 KiB, one immutable request and one bounded waiting buffer, with 24-hour expiry.
It contains only the fixed diagnostics and a local hashed account fence; no photo,
caption, token or raw account ID. Existing AsyncStorage and the already-locked
pure-JavaScript hash dependency require no native build or new service. Expiry
makes data immediately ineligible; deletion runs while active or on the next
startup/wake if the OS has suspended the process. Read limits remain disclosed.

Before the durable-outbox correction, an iPhone offline failure appeared in the open Dev portal without
refreshing; the owner confirmed the successful retry reached the feed. Recovery
delivery was not verified for that older attempt. The controlled Android retry
recorded failure at 11:16:53 Mountain, upload/submission confirmation at 11:17:41
and feed rendering at 11:17:42. All recovery steps arrived at 11:18:20 and the
already-open portal changed to Stage recovered without refresh.

## Durable-outbox native acceptance

Fresh tests used `[STAGING TEST] Reporting restart check` with only the approved
`@iphonestage2` and `@iphonetest1` accounts. No source edits or portal refreshes
were used during these attempts. All times below are December 18 Mountain time.

- Android's offline upload failure at **11:33:33** was followed by a forced stop
  while both emulator networks were still off. The process was confirmed absent.
  After connectivity was restored and Dev reopened, that saved failure arrived
  at **11:34:59** and appeared automatically in the portal. The submission stayed
  pending: the diagnostic outbox did not replay a member command.
- The physical iPhone owner completed the offline failure, reconnect, retry and
  app-switcher close/reopen instructions. The same journey contains failure at
  **11:35:07**, upload confirmation at **11:35:41**, and submission/feed at
  **11:35:42**. Receipt was **11:37:55**. The already-open portal automatically
  showed Stage recovered and all four steps; only its disclosure was expanded.
- A second Android attempt failed offline at **11:37:09**, then confirmed upload
  and submission at **11:38:57**, with feed display at **11:38:58**. Dev was forced
  stopped and reopened after the feed return, before recovery delivery. The
  retained batch arrived at **11:41:28**. The expanded portal history changed
  from No recovery reported to Stage recovered without refresh or navigation.
- Read-only SQL confirmed **one post and completed status per account** for the
  fresh occurrence. A scoped read of the Android diagnostic storage entry after
  acknowledgement found no pending batch or submission observations; only new
  routine read counts remained. The temporary private database copy and one-off
  inspection helper were removed. Both emulator networks were restored on.

These checks establish recovery delivery after native restart, not instantaneous
monitoring: diagnostic backoff and portal reconciliation introduced roughly
two-to-three-minute recovery-display delays without delaying posting. The first
Android failure intentionally abandoned by the process-stop test remains an
unrecovered journey; a later, separate attempt must not rewrite that history.

Offline regression tests cover restart with an uncertain immutable batch, queued
recovery, expiry, acknowledgement deletion, cold-start account mismatch, logout
during a pending storage write, strict field/size/platform validation and storage
failure. They do not substitute for native acceptance.

The 40 focused mobile tests, root typecheck/lint/size/hygiene and separate web
typecheck/lint passed. The three portal history presentation tests passed again.
Full coverage/PR checks are still separate gates; no application builds were run.
Metro emits a non-fatal export-resolution fallback warning for the already-locked
`@noble/hashes` 1.8.0 package. Native hashing/storage and delivery passed, but the
packaging warning remains to review before release. No warning suppression or
unrelated dependency upgrade was introduced during native qualification.

The synthetic two-account fixture used an existing grace deadline. The unfinished
Android row was marked missed by cleanup and restored to its existing deadline
only after verifying no post existed. Completed iPhone data and member lifecycle
rules were not changed. This fixture exception does not qualify normal expiry.

## PR/package checks

PR #136's initial application and database jobs passed; all 17 coverage
percentage budgets passed. Both failing jobs stopped on existing web artifact
size limits. The correction excludes Staging history from the retained entry and
uses Vite's supported Terser minifier with two compression passes for Staging
only. The dependency is pinned in the separate web lockfile; unsafe transforms,
browser targets, chunk boundaries and all budgets remain unchanged.
Local exact packages are 162.8 KiB sign-in / 508.3 KiB total; retained connected
is 173.9 / 499.3 KiB. Two release-SHA builds emit identical asset bytes, modules
initialize, and all 11 packaged browser checks pass. The recovery contrast audit
now waits for the asserted final theme color instead of measuring a transition.
Full web checks passed (743 tests), as did root typecheck/lint/size/hygiene and
14 isolated reporting/read/package regressions. Fresh exact-head CI and hosted
verification were separate gates; these local checks did not establish deployment.

## Hosted Staging closeout

PR #136 merged as `91796a7b99e1e8aa0e35a2f5babcdabc45d03d33` after all four
exact-head checks passed in run `50368629273`. All four main checks passed again
in `50371818164`, including the 17 independent coverage budgets. The PR coverage
run included 331 application suites / 5,840 tests and 845 browser tests.

Staging workflow `50374421280` completed package, deployment and verification.
The public release identity matches the merge commit. Receipt:

- Deployment: `5daf28dc-e178-43bd-991f-b7c8ad332201`.
- Rollback deployment: `06db0949-7020-4613-997b-a951481ff18f`.
- Package SHA-256: `81dfe093cfe595196f415aa5dcddc03fb986931e7a0cf77d0f9b1f37015315da`.
- Configuration remained unchanged; source, security headers, runtime flags and
  same-origin/cross-origin session checks passed.

Signed-in hosted Staging displays the retained Android 11:37 and iPhone 11:35
restart-test histories: offline failure, successful upload, successful submission
and feed display. The abandoned Android attempt remains unrecovered, rather than
borrowing a later attempt's success. No new member submission or native build was
needed for hosted acceptance. Private deployment evidence is retained alongside
the backend rollback records.

After the single initial reload to load the deployed assets, the device-read
timestamp advanced from **12:48:17 to 12:49:15 Mountain** without Refresh,
navigation or another reload. Both detailed histories remained expanded and
live updates stayed connected. This verifies hosted read reconciliation; the
new failure-to-recovery transitions and restart delivery were exercised earlier
in native Dev, not repeated against the hosted page.

## Rollback and evidence

Private preflight, source hashes, transaction rehearsal, retaining SQL inverse,
before/after function captures and installation receipts are under the OS Temp
`doji-submission-reporting-20261218` evidence directory. Do not commit credentials,
provider responses or device photos. `qualified-final` is the authoritative SQL
qualification; earlier rehearsal artifacts are superseded. Runtime rollback uses
the captured packages, not regenerated entry gates. SQL rollback preserves the
bounded evidence and restores the captured original reader.
