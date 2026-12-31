# Account/session and profile-save monitoring — Staging

## Scope and state

Owner approved Staging monitoring only, including failure/recovery and automatic
portal updates. Authentication, member commands, reward rules and production stay
unchanged. No iOS or Android builds were run; web-only PR checks and hosted Staging
qualification are authorized. Backend monitoring
artifacts were independently packaged and deployed. PR #145 merged as `343c788`
after protected checks; all main checks and the Staging-only deployment passed.
December 31 live Dev failure/recovery and hosted UI acceptance passed. Mobile
monitoring and the concise profile-save feedback remain source/Dev-only, not a
native release.

Based on reviewed main `eaa7bd9a81fcc1ef758c6b1dc4313eb7e17b8a8a`.
Staging project: `ohrcupagdoilkwhecict`.

## Boundaries and privacy

- Fixed sign-in, sign-up, session restore/renewal and profile-save observations
  reuse the authenticated reporting endpoint, immutable diagnostic retry batch,
  32 KiB/24-hour outbox and existing bounded private history.
- Pre-login evidence stays memory-only, capped at 24 events/15 minutes, until
  authentication. Failures that never authenticate remain a coverage gap. The
  existing Auth audit table was empty; no provider logging was enabled.
- No credentials, profile fields, raw errors or member identifiers enter event
  fields. Expected rejection and unknown outcomes are not success/failure rates.
- Profile commands retain original keys, payloads and explicit retry. HTTP token
  success alone cannot establish session renewal; SDK confirmation is required.
- Portal history uses existing Operations/MFA authorization and visible health
  reconciliation. No new timer, socket or auth dependency was added.

## Qualified backend installation

Isolated, network-disabled SQL tests and a rolled-back Staging rehearsal verified
gates, denied member/anonymous grants, privacy validation, duplicate batches,
failure/recovery, mixed-operation rejection and rollback. The Staging qualifier
hashed source/fixtures and compared public/auth/storage/member function and policy
fingerprints before installation and afterward. Database size was about 54.3 MB.
Only diagnostic public ingestion/read functions were excluded from the unchanged
member-contract comparison.

The employee runtime retained its exact deployed entry and all unrelated modules;
only five fixed monitoring modules changed. The reporting runtime changed only
the diagnostic phase/outcome validator; its destination/auth entry was identical.
Deployed readback hashes matched:

- Employee: `33883921734daa70149db3182802a6d3c73d85b4aabfd122256d868271f759c0`.
- Reporting handler: `ac08f56bcf71b6098c4546c09e5af3b3652e6dfeb57a67ee39ec8ba38f2a0627`.
- Previous employee: `a4e929ecf4f1e810902015b907c16ad688f8eeed0cdb71e5ab261fe9dad68a13`.

Private captures, receipts and rollback SQL are retained outside Git under the
OS temporary directory `doji-account-monitoring-20261218` (`qualified-v2` is the
installed SQL qualification). Earlier preparation attempts did not install SQL.

## Verification and remaining gates

Focused auth/bootstrap/profile regression tests, diagnostic queue/context tests,
safe employee projection/permission tests and backend package-scope tests passed.
All 143 web suites / 746 tests passed, as did web typecheck/lint, root typecheck,
lint, source-size and hygiene checks at the implementation checkpoint. The full
root Jest suite passed: 333 suites / 5,849 tests. Coverage budgets and protected
exact-head PR gates remain separate pre-merge requirements.

Android Dev was restarted against the existing Staging setup. Two actual
`session_restore` confirmations arrived at 20:54:08 and 20:55:09 UTC. This proves
native reporting transport, not profile-save or whole-authentication acceptance.
At that checkpoint no new profile-save test had been submitted and the Dev employee
session expired. The December 31 acceptance below supersedes those live-test gaps.

At that checkpoint the remaining gates were profile-save failure and explicit
recovery, no-refresh updates while history stayed open, renewed-session evidence,
physical iPhone observation, and protected PR/hosted UI qualification.
Do not treat fixture results or source compilation as those live checks.

## Dev continuation — December 31

Monitoring-only source was isolated on `codex/account-profile-monitoring-finish`
from reviewed main `9dd4054`; the older mixed worktree is preserved. Released
recovery/Sentry changes remain intact; native comparison helpers and portal-unrelated
work were not imported. Both Dev servers use the existing Staging setup. No hosted
runtime, SQL, production configuration or native artifact changed in this continuation.

A monitoring reset now fences an already-running observation, preventing a changed
login identity/operation from receiving a late result. Focused tests cover explicit
profile retry retaining the same diagnostic journey and command key, validation
rejection, account-change fencing and a confirmed save followed by UI refresh failure.
Root/web strict typechecks, lint, source-size and hygiene checks passed. The full
mobile suite passed (342 suites/5,954 tests), as did all web tests (144 suites/750 tests).
The isolated network-disabled database harness passed account capture, privacy,
authorization, replay, failure/recovery and exact retaining rollback checks.

### Live Dev acceptance

After the owner signed into the localhost employee portal, the existing iPhone
Dev client and Android emulator loaded this checkout against the fixed Staging
project. Both clients' reporting gate and authenticated state were verified without
printing tokens or profile fields. Fresh session-restore confirmations appeared
for iOS at 18:58:59 UTC and Android at 19:00:27 UTC.

- **iPhone profile save:** the owner used `@iphonestage2`, left fields unchanged,
  disabled connectivity and pressed Save once. The phone retained the uncertain
  intent and offered explicit retry. The portal received `unconfirmed` at 19:01:02
  UTC with an offline indication. After connectivity returned, the owner pressed
  Retry previous save once; errors cleared and the phone returned to idle.
  The same expanded portal journey became **Recovered**, retaining the unconfirmed
  row and adding `confirmed` at 19:03:43 UTC (received at 19:03:45 UTC).
- **Android session renewal:** the existing test account stayed signed in. After
  verifying that Android had no default network, one SDK renewal call returned an
  error after 25.5 seconds. Its existing SDK transport retries produced eight failed
  observations from 19:04:02–19:04:27 UTC in one journey. Connectivity was restored;
  one explicit SDK renewal succeeded in 1.178 seconds, and the SDK auth event
  confirmed renewal at 19:05:31 UTC (received at 19:05:38 UTC). The same expanded
  portal journey changed from **Failed** to **Recovered**, preserving all failures.
  An earlier healthy control finished before the offline transition and was not
  counted as the failure test.

The existing Chrome document stayed on Device reports throughout: no Refresh,
navigation, reload or remount was used to obtain either update. Both histories
remained expanded. Their device timestamps, receipt timestamps, offline flags and
confirmation rows were inspected in the rendered UI. Both devices retained their
sessions and acknowledged their observation queues. The emulator's connectivity
was restored and the temporary local debugger helper was removed. No native capture,
build, runtime installation, auth setting, backend contract or production change
was made. The emulator initially had cold-start ANRs before Metro connection; it
subsequently opened its existing client without rebuilding. This is not a native
startup-fix qualification.

The owner identified duplicate, wordy profile-error messages during the offline
test and authorized a narrow UI correction. Edit profile now lets the shared retry
panel own its save feedback: “Profile save not confirmed. Check your connection
and retry.” It displays one error, preserves definite rejection feedback and clears
after an identical retry succeeds. Component/screen regressions cover these states
without changing the command payload, key, validation or retry behavior. This is
source/Dev-only; the hosted web deployment does not ship mobile binaries. Signup and
failed sign-in that never reaches authentication are not claimed as live-tested.
The following closeout supersedes the pending merge/deployment gates. Dev servers
remain available against Staging.

### Hosted Staging closeout — December 31

- PR #145 exact-head checks passed in run `53024202161`; main `343c788f43f36258cd97acee4e355b061d85c8b5`
  passed application, database, coverage and web-migration in run `53026223000`.
  All 17 independent coverage budgets remained at least 90%.
- Automatic Admin staging run `53028418032` deployed only the Pages package to
  `doji-admin-staging`. Its receipt is `verified`, stage `complete`, deployment
  `9c302ad2-5dc1-490b-9067-53e1b50ddc93`; retained rollback deployment is
  `4722aeff-0e0e-41e8-a958-b101a9909da2`. Public HTML asset paths match the exact
  merged SHA. No SQL, Edge, Worker, mobile or production deployment occurred.
- The unchanged bundle budgets passed: 162.9 KiB sign-in and 508.9 KiB total.
  Staging-only compression uses three safe passes; no budget or retained
  production-entry compression setting changed.
- The authenticated hosted Device reports screen displayed the same iPhone
  unconfirmed/confirmed save and Android failed/confirmed renewal histories from
  live Dev acceptance, including device times, offline indications and receipt
  times. Both were expanded. After initial loading of the new deployment, the
  read timestamp advanced from 19:54:57 to 19:55:54 UTC with no Refresh, reload or
  navigation, and both histories remained expanded. No browser errors were
  reported. This proves hosted reads/reconciliation of the existing test evidence;
  it is not another native failure injection.
- Local focused profile tests passed (45 tests); full root Jest passed 342 suites /
  5,956 tests and web passed 144 suites / 750 tests. Four unchanged editorial
  assertions differed only on system Chrome's CSS serialization (`flow-end` versus
  `flex-end`); all four passed using the pinned browser, as did full protected CI.

Coverage limits remain explicit: failed sign-in that never authenticates cannot
deliver the bounded pre-login report; signup and every authentication failure mode
are not claimed as live-tested. Missing reports never establish whole-app health.

## Retaining rollback

Stop opt-in Dev collection and restore the captured two Staging runtime packages.
Apply the reviewed `account_monitoring_v1.rollback.sql`: disable account capture
and restore the saved public ingestion/getter definitions. Retain all evidence,
receipts and the submission-only private history filter so old clients never
receive account events as submission failures. Existing submission reporting stays
enabled. No member/auth rollback or production operation is needed.
