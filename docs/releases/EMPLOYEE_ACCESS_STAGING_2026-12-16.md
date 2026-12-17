# Employee access and membership-only groups — Staging

The owner approved employee-only access replacement, membership-only groups and
live permission updates in Dev against Staging. No production, member behavior,
WorkOS account changes, emails or new external services are included. A subsequent
explicit approval added only the Staging Ably access-channel resource restriction.

## Implemented boundary

- Standard MUI controls, required audit reason and explicit confirmations. Existing
  role names/descriptions are shown accurately; Operations is not an observer role.
- One atomic role replacement removes omitted roles. Empty roles remove access;
  disable retains history. Stale versions, unsupported roles, duplicate payload
  keys and last-active-administrator removal are rejected. Pending access stays pending.
- Versioned group membership replaces atomically and is independent of permissions.
  No invites, delivery, provider synchronization or reactivation workflow is added.
- Actor/time/reason/before-after receipts, bounded directory/groups and cursor history.
  Unknown outcomes retain their exact payload and request key for explicit retry.
  No automatic command retry or browser persistence is added. Losing the session
  discards the local pending intent; cross-session access-command recovery is not
  implemented and must not be inferred from moderation's separate recovery journal.
- Existing employee Ably socket receives exact private access/directory hints;
  it rechecks permissions and invalidates authorized reads without new polling.
  Business-only access does not grant moderation topics. Tokens remain short-lived,
  not instantly revoked; each read and command reauthorizes.

## Deployment and rollback

Source is based on reviewed main `f2062e9`, branch `codex/administration-access-staging`.
The additive `employee_access_v1` overlay installed disabled after isolated tests
and an exact rolled-back Staging install/disable rehearsal. Existing function,
owner/ACL, public/Auth/Storage grants and policy fingerprints stayed unchanged.
The gate was then enabled only in `ohrcupagdoilkwhecict`.

Only `employee-portal-v2` was deployed. Fresh predecessor capture:
`616691351cb7f647f75588e864d865c720b1daa7001f6ccb0bc65aae516a34c2`.
Captured deployed runtime matches the candidate SHA-256:
`1fd634a4c828eb59ae4e4fa3d2024f6710c2477b5ca5dde7c1bdb9f117ae2666`.
The comparison allows only the access contract, dispatcher, restricted SQL allowlist,
resource signer, runtime gate and Staging entry. Authentication/provider modules
and dependency versions matched the predecessor. No shared relay or member runtime
was deployed. Existing employee moderation and recovery flags remain enabled.

Private evidence and retaining runtime are under
`%TEMP%/doji-access-staging-20261216/{before,candidate-final,after}`.
Rollback disables `employee_access_settings` and restores the captured runtime.
It must retain access outcomes, groups, membership and receipts; reconcile any
unknown command before issuing a different replacement. No destructive inverse exists.
Hosted Pages was not deployed; only employee-login Dev enables the new UI flag.

## Verification and remaining acceptance

- Network-disabled database: permissions/MFA, exact replacement, stale edits,
  identical retry, last administrator, group membership without access changes,
  history, scoped hints, disabling, pending preparation and retaining rollback passed.
- Deployed Staging contract exercise passed replacement, identical retry, stale
  edits, denied non-manager access, group removal, scoped hints, disabling and
  caller-claim restoration. Every exercise write rolled back. Two explicitly
  labelled synthetic employee principals remain for browser acceptance; neither
  has a provider login or member account.
- Runtime signing: private channel isolation, denied directory subscription and
  authority change during signing passed. Existing resource/auth boundary suites ran.
- Web unit suite: 694 tests across 126 files passed with two workers. One unrelated
  password-feedback timing test failed under the initial highly parallel run and
  passed individually and in the complete rerun; its source was not changed.
- UI tests: required reason, removal of old roles, stale-edit selection retention,
  membership-only payloads and immutable explicit retry passed.
- Realtime tests: Business-only permission loss clears protected cache/session,
  directory hints invalidate team reads and repeated authorization does not add
  subscriptions. These are synthetic transport tests, not live employee sign-in proof.
- Strict root/web/portal/tooling types, root/web lint, source size and hygiene passed
  before the final evidence additions; rerun those gates before PR review.
- Offline runtime suite and 26 follow-up package/authentication boundary tests passed.
  Local Staging build and emitted-module checks passed at 164.7 KiB sign-in and
  491.0 KiB total compressed JavaScript, within unchanged budgets. Repository
  hygiene and handbook links passed after the evidence additions.

## Signed-in Dev acceptance

Fresh employee login on December 16 exercised real Staging commands through the
Dev browser, with no document refresh:

- Synthetic reviewer A: Operations replaced with Business reviewer, then all roles
  removed. Both saves displayed the authoritative result and actor/time/reason with
  before/after history. No actual employee's access changed.
- Group `[STAGING TEST] Access acceptance 2026-12-16` created with synthetic A/B,
  then B removed. Group `3da81c66-1d94-41b5-9c1b-c58f770eec87` retains only A.
  Membership did not restore A's removed permissions. Creation/removal audit entries
  appeared; reason was required and blank confirmation stayed disabled.
- A stale membership save from a second tab was rejected with a conflict rather
  than overwriting the newer membership. The observer tab was not refreshed.

Initial cross-tab acceptance failed. Both tabs
reported live updates unavailable. The browser received Ably channel denial 40160
on its exact private access channel. A bounded read-only check of six newly created
`staff:access:*` outbox entries found none published, with Ably HTTP 401
`Unauthorized to publish to channel`. No outbox entries were deleted, manually
retried or mislabelled delivered; existing bounded delivery retries remain intact.

After separate owner approval, the existing Doji Staging `staging-runtime` key
(`eVKl2g.pmnIEA`) gained only the `staff:access:*` resource pattern. Saved settings
were read back in Ably. Existing resources, capabilities, revocation settings and
key material remained unchanged; the production app was untouched. Browser tokens
remain subscribe-only and exact-channel; employees never receive the wildcard.
Provider rollback removes only the added pattern after disabling the feature,
not the shared Staging key. See [Ably capability limits](https://ably.com/docs/auth/capabilities).

Following the saved grant, Dev showed live updates connected. A newly opened
observer tab was kept untouched during each write in the original signed-in tab:

- Group B added, then removed: checkboxes and expanded history updated automatically.
- Reviewer B Operations replaced with Business reviewer: the observer removed
  Operations and selected Business reviewer automatically.
- Reviewer B's remaining role removed: all observer role checkboxes cleared without
  navigation or refresh. Both synthetic reviewers now have no roles; the group retains A.
- A bounded read of all six new personal/directory outbox entries confirmed each
  published on its first attempt with no error. Earlier failed hints were not
  deleted or manually replayed; authorized reads reconcile current state.
- The final simplified UI separates Groups and Employee access with standard MUI
  tabs. Group selection shows the count; the member list contains only members,
  with searchable addition, named removal and explicit saving. Live addition and
  removal passed; switching tabs preserved unsaved selections.
- History is a plain actor/action/member/date line, with no nested accordions,
  reasons or before/after text. Names resolve from the authorized directory;
  missing identities use an explicit unavailable-member label, never invented names.
  Full audit receipts remain unchanged in storage. Nine focused history/editor
  tests passed, including partial-directory blocking, stale drafts and cancellation.
  Strict web types, web lint, source size and repository hygiene passed. The final
  UI artifact remained within existing budgets (164.7 KiB sign-in, 491.6 KiB total)
  and passed emitted-module startup checks; disposable build output was removed.

Synthetic principals use fake provider subjects and cannot prove real WorkOS
sign-in. Target-session revocation still requires an eligible test session; do not
change an actual employee's access to disguise that gap. The observer checks above
used two administrator tabs, not the affected employee's authenticated session.
No production, email or member changes occurred. No complete end-to-end readiness
claim is made until that remaining session check passes.

## Directory and full-page membership refinement

The revised Dev UI opens active employees into separate Access and Groups sections.
Groups use linked cards and counts; creation and editing share a full-page,
searchable MUI transfer list. Group saves require neither a reason nor a second
confirmation. History is not displayed; stored audit receipts are retained.

The employee-only directory overlay adds bounded active-employee search and exact
member lookup, including members outside the first result page. Isolated tests
covered 105 employees, pagination, literal search, authorization, missing members,
reason-free group commands, idempotent retry and exact rollback. A rolled-back
Staging rehearsal preceded installation; existing member functions, grants and
policies remained unchanged. The runtime upgrade changed only the employee access
route contract. Downloaded installed runtime hash matched
`82568efbb6c2c5b170b4c387b235dfa24b3ea1484d3ea5ee96c7422c1d6f0d47`.

Live Dev checks passed creation, searching, moving members, direct saving and
employee-page membership removal. An untouched second tab updated its group count
from one to two without refreshing. Only synthetic reviewers were changed; the
new `[STAGING TEST] Member picker` group retains both for further testing.

All 703 web tests across 128 files passed, along with root/web typechecking and
lint, database qualification, runtime tests, source size and hygiene checks.
The UI build passed startup and size checks (164.7 KiB sign-in, 492.9 KiB total).
No hosted UI, production, provider identity, email or member behavior changed.
The affected-employee session check described above remains outstanding.

## Dedicated affected-session test identity

The owner separately approved a dedicated Staging test employee, without emails,
production access or changes to Gavin/Kedd. `[STAGING TEST] Open-session reviewer`
(`77155e6b-f110-4b45-9e47-b495b1f3cfff`) was prepared active in Staging with `moderator`
and `business_reviewer` only. Its new identity is in the intentionally shared employee
directory; only Staging received an application mapping and role grant. No production
application/database, member account, invitation or email endpoint was changed/called.
The synthetic non-deliverable contact is preverified only for this test identity;
normal password/authenticator authentication remains required.

Bounded readback confirmed its exact roles and no member login. Gavin/Kedd employee
and principal fingerprints match the pre-setup snapshot. An initial post-commit
verification expected two query results where the CLI returns only the final one;
separate read-only queries corrected that check, without replaying setup.

The credential and preparation/verification receipts are under the owner/SYSTEM-only
`%TEMP%/doji-access-session-20261216`, never Git or browser storage. The owner completed
password/authenticator sign-in in a separate in-app browser, leaving Gavin's Chrome
session intact.

### Affected-session acceptance

Both changes used the employee access UI in Gavin's Dev session and the existing
atomic Staging command. The affected browser was not refreshed, navigated, signed
in again or hot-reloaded between each save and its observed access removal.

- With both roles, the test session opened synthetic report RPT-0058 and its evidence
  and recorded decision. Removing `moderator` replaced the record with
  “Report access is unavailable.” Its content and record controls disappeared.
- After that automatic denial was observed, normal in-app navigation opened the
  Business queue and synthetic application `a6100000-0000-4000-8000-000000000001`.
  Remaining `business_reviewer` access still authorized queue and detail data.
- Removing that final role while the application stayed open automatically cleared
  the workspace and displayed employee sign-in with “Your employee session ended.
  Sign in again.” The admin editor confirmed all roles cleared.
- Bounded Staging readback confirmed `roles=[]`, active test identity, no member
  login, and unchanged full employee/principal fingerprints for Gavin and Kedd.
  The test identity and audit history remain; no access was restored after testing.

This closes the earlier affected-session gap for Dev against Staging. It does not
qualify a hosted Access frontend, production, or unrelated Business workflows.
Business overview counts showed “Staging work read failed” while its queue/detail
reads succeeded; retain that as a Business-section issue, not a permission-test pass
for overview counts. No emails, production changes or member-session changes occurred.

## Hosted frontend readiness review

The Staging-only Pages builder now enables the installed Access and Groups contract.
It still produces no production artifact. Failed member reads expose an explicit
retry and retain selections; paused or failed required reads block saving. These
small UI fixes were also applied to the running Dev copy without changing its
Staging bindings. The approved group-card and full-page editor design is unchanged.

Fresh local checks passed: 704 web tests across 129 files, strict root/web types,
root/web lint, source-size checks, isolated employee-access database qualification,
and 42 runtime/authentication/package tests. Installation checks reject repeated
installation, unchanged upgrades and unrelated runtime drift.

The exact Staging package passed all five package checks and four browser checks,
including employee search/detail, reason-free creation, transfer-list membership,
failed-read recovery and explicit identical-key retry after an uncertain save.
Every browser upstream was synthetic and unexpected requests were blocked. Both
builds produced identical assets; startup and unchanged byte budgets passed at
164.7 KiB sign-in and 493.0 KiB total compressed JavaScript.

Still required: reviewed protected PR with exact-head CI (including the independent
coverage budgets), main checks, separately authorized hosted Staging deployment,
then signed-in hosted acceptance. Local packaged tests and the earlier live Dev
permission tests do not replace that hosted acceptance. No deployment, production
change, email, provider change or real employee access change occurred in this review.

### PR packaging correction

PR #122's first web CI run found the retained connected artifact 732 bytes over
its core allowance. Its entry has no redesigned Access UI, but the shared session
controller bundled the new command anyway. The documented Vite build-mode boundary
now excludes that Staging-only implementation and its private subscriber from
`connected`; Dev and `moderation-staging` retain the feature behind the runtime gate.
Both artifact tests enforce the intended inclusion/exclusion. No size cap changed.
Local checks passed at 173.9 KiB sign-in / 499.3 KiB total for the retained entry
and 164.7 KiB / 493.3 KiB for redesigned Staging, including emitted initialization,
all five package tests and all four packaged browser tests. Realtime tests await
dynamic module loading before exercising the same session-revocation assertions.

### Web tooling security patch

The PR audit identified critical Vite advisory
[GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7).
The separate web workspace moves from 8.3.4 to the patched 8.3.7 release, including
its required Rolldown/PostCSS dependency updates. Root/mobile locks and deployment
settings are unchanged. The high-severity audit gate passes; nine moderate tooling
findings remain in the existing ESLint/minimatch and semver dependency chains.
No blanket audit fix, production deployment or additional service was used.

### Hosted acceptance and direct-save follow-up

PR #122 merged as `c70a0c2d85148bc198861bd6d37e55df6f426d32`.
Main run `49944681187` passed all four jobs; Staging run `49946773044`
passed plan, package and deployment. Hosted `release.json` and the loaded
workspace asset both identified that exact Staging source.

Signed-in hosted group creation, addition and removal updated an untouched second
tab without document refresh. An unsaved group draft survived a concurrent member
change, displayed its stale warning and blocked saving. Reload selection restored
the authoritative values. The synthetic acceptance group ended with reviewer A
only. Gavin/Kedd fingerprints matched the retained baseline; the dedicated
open-session employee remained role-free. Hosted permission-removal acceptance
is not complete and must not be inferred from the earlier Dev result.

The owner requested direct access saves with no reason or confirmation dialog.
The candidate replaces the dialog with the same session-fenced save mechanism used
for groups, preserving immutable explicit retries and MUI loading/disabled controls.
`employee_access_direct_save_v1` relaxes only the private command's reason validation
and records absent audit reasons as NULL; it changes no shared table constraint,
public/member function or permission. No invented reason is recorded. Its guarded
inverse restores both exact private function definitions without deleting history.

Seventeen focused UI/contract tests passed, including uncertain retries, concurrent
taps, failed follow-up reads, stale edits and session fencing. The network-disabled
database test passed reason-free replacement/disabling, authorization/MFA denial,
last-admin protection, audit attribution/time, private hints, exact rollback and
unchanged public/member function/grant fingerprints. Web types/lint and repository
size/hygiene passed before the final test additions; protected exact-head checks
remain required. Restore the prior UI before reverting SQL.

After explicit Staging approval, the exact two-function rollback was captured and
the live transaction rehearsal applied the forward change, exercised reason-free
synthetic commands, restored the definitions and rolled back all fixture writes.
The subsequent install committed only those two private definitions. Readback
verified unchanged non-target functions, policies, grants and Gavin/Kedd records;
the dedicated test employee remained role-free. Private rollback receipts are in
`%TEMP%/doji-direct-save-evidence-Shkydz` and remain untracked.

The matching UI was connected to the running Dev checkout only after each replaced
file matched the reviewed baseline. All five exact-package browser tests passed,
including direct access save without a dialog/reason and immutable retry; web types
and the seventeen focused tests passed again. The package stays within unchanged
budgets at 164.7 KiB sign-in / 492.4 KiB total compressed JavaScript.

### Direct-save live Dev acceptance — December 17

After the owner's explicit grant approval, Gavin's employee-login Dev session
saved Moderation reviewer and Business reviewer directly for the dedicated
synthetic employee at 16:19:45 UTC. No reason or confirmation dialog appeared.
That employee signed in separately with password/MFA, opened RPT-0058 and remained
on the report while Gavin removed Moderation at 16:21:58 UTC. Without any refresh
or navigation in the observer, protected content cleared to "Report access is
unavailable." The same session then read the synthetic Business queue and record.
Removing Business at 16:22:51 UTC cleared that open record and returned to sign-in
automatically, again without refreshing.

Final read-only Staging checks confirmed roles `[]`, unchanged Gavin/Kedd employee
and principal fingerprints, and unchanged non-target functions, permissions,
policies and table grants. All three access receipts retained the correct actor,
time and before/after roles with an empty reason; matching shared audit rows retained
NULL reasons. No report/business action was executed. Hosted UI still serves
PR #122; the reviewed frontend update and hosted permission-removal acceptance
remain required. This verifies Dev against Staging, not hosted UI parity or a
production release. No production changes, emails or provider changes were made.

### Hosted direct-save acceptance — December 17

PR #123 merged as `4eab59d6abeffb7cfd4616f7268e052c8cf8901c`. All four exact-head
PR/main jobs passed in runs `50101140479` and `50105417994`. Staging deployment
`50108446264` attempt 2 completed verification at deployment
`02d9c82a-540a-4f3e-9f96-c992e90985ac`; release metadata and loaded browser assets
matched the merged source. Attempt 1 uploaded successfully but failed its immediate
entrypoint check. Readback subsequently showed the correct source/security headers
before rerunning only that failed deployment job with the identical package. The
original failure cause is not proven. Both receipts are retained; the pre-change
rollback deployment is `ee40e64a-a920-42b2-a81a-8c27fbd47b65`.

On the new hosted artifact, adding/removing synthetic reviewer B updated an untouched
group tab from one to two to one members without refreshing. The saving tab briefly
showed a follow-up read error, then reconciled to the saved one-member state without
another command. The acceptance group retains reviewer A only.

The owner approved a temporary grant to the dedicated test employee. All three
hosted saves were direct, with no reason field or confirmation dialog:

- 17:10:50 UTC: grant `moderator` and `business_reviewer`.
- 17:18:33 UTC: remove Moderation while its separately password/MFA-authenticated
  session displayed RPT-0058. Without refresh or navigation, report content cleared
  to "Report access is unavailable." Normal subsequent navigation still read the
  synthetic Business queue and application.
- 17:19:06 UTC: remove Business while that application remained open. Without
  refresh or navigation, the workspace cleared to sign-in with "Your employee
  session ended. Sign in again."

Final bounded read-only verification confirmed roles `[]`, unchanged Gavin/Kedd
employee/principal fingerprints and unchanged member contracts, grants and policies.
Each receipt retained the expected actor, timestamp and exact before/after roles
with no reason; the corresponding shared audit reason is NULL. No report or
Business workflow command was executed. These results close the scoped hosted
Access and Groups acceptance gap. No production, member-session, email or provider
changes occurred; other portal sections remain independently unqualified.
