# Current state and handoff gaps

Mobile release status updated December 31, 2026 (UTC); other entries retain their
recorded dates. This separates source, recorded deployments and owner
device reports; it is not a fresh probe of every production service. Owner: Gavin
Fahey. Repository access does not authorize cloud changes, spending or member actions.

## Current surfaces

Employee directory and My work information are connected in employee-login Dev
through the Staging-only `employee_people_v1` bridge. Reads project active
employees' work fields only; private HR/onboarding and access records remain
restricted. The narrow runtime and retaining rollback passed isolated permission,
paging and rollback checks; deployed source matches the candidate. Live employee-login
directory, work-detail and reporting-line updates passed without refreshing; synthetic
work edits were restored. My work's self read passed. The owner explicitly skipped
the remaining ordinary-employee browser/private-HR, changing-self and open-session
revocation checks after test sign-in remained blocked; these are not passing results.
The dedicated test employee has no roles or group memberships, confirmed in hosted
Staging. Its owner-run password reset remains unconfirmed; the existing TOTP factor
is unchanged. No emails were sent. Live installed-contract
denial/grant checks passed before that grant. The hosted Staging browser flag is
prepared for protected-PR promotion; deployment and live acceptance are still pending.
Production remains disabled. PR #155's four main checks passed;
its docs-only Staging pipeline skipped package/deploy.
See [directory qualification](releases/EMPLOYEE_DIRECTORY_STAGING_2027-01-01.md).

HR onboarding preparation, employee work details and reporting lines are qualified
in Dev and hosted Staging after PR #154 / main `4fc09a7`. All four PR/main gates
and the Staging deployment passed. Hosted employee-login checks verified automatic
onboarding/table/reporting-line updates, required-owner validation, reporting-loop
rejection and stale-draft protection. Existing contracts and employee identity/access
fingerprints remain unchanged. Records do not create accounts, activate access or
send messages. Production stays unchanged; Employee experience is next, Business
last. See [HR qualification](releases/HR_FOUNDATION_STAGING_2027-01-01.md).

Slow/failed request investigation is connected in employee-login Dev against the
approved Staging-only monitoring extension. It projects existing routed-read and
forwarded-command logs, failure stages, durations and latest failure/recovery
episodes. Live collection failure and recovery updated the same open Dev panel
without refresh; a real feed-preview timing was displayed. Member functions,
policies, request behavior and production are unchanged. The local package passes
at 507.8 KiB total / 161.4 KiB sign-in within unchanged limits. All 15 exact-package
browser checks passed, including failure/stale/recovery updates, permissions and
retained selections without refresh. Administration now has two permission-aware
destinations, explicitly bounded directory counts and standard MUI small-screen
navigation. Existing request problems link from the health overview to evidence;
no additional monitoring is introduced by this UI cleanup. PR #152 merged as
`3900dfa`; all four PR and main gates passed. Hosted Staging is qualified at that
source: directory/group screens, investigation links, measured request details,
failure/recovery history and automatic updates with expansion retained. Deployment
verification passed on the inspected second attempt; both receipts are retained.
This is not a production release or a claim of complete monitoring coverage.
See [verification and limits](releases/REQUEST_INVESTIGATION_STAGING_2027-01-01.md).

Request speed/gateway monitoring is verified in Dev and hosted Staging after
PR #150 / main `0172577`. All four PR/main gates and the Staging deployment passed;
the package remains 508.7 KiB total / 162.5 KiB sign-in within unchanged limits.
The overview link and real aggregate timings were verified through employee login.
A monitoring-only token denial and restoration updated the same open hosted panel
and failure/recovery history without refresh. Existing member functions, policies
and collector authentication are unchanged. Missing traffic remains unverified;
collection recovery is not proof of gateway recovery. The Worker-scoped read token
expires January 7, 2027 and needs separately approved renewal. No production or
native changes.
See [qualification and limits](releases/GATEWAY_HEALTH_STAGING_2027-01-01.md).

Server request/sign-in monitoring is verified in Dev and hosted Staging after
PR #148 / main `b1dbe26`. All four PR/main gates and the Staging deployment passed;
the package is 507.7 KiB total / 162.5 KiB sign-in within unchanged limits.
The hosted overview link, advancing readings and a synthetic rejected sign-in
updated the open detail panel without refresh. Rejections remain separate from
service failures; lanes with no traffic are explicitly unverified. Live collector
failure/recovery passed in Dev, with outage/stale/recovery fixtures tested against
the exact package. Existing member/auth contracts and policies remain unchanged.
Coverage is bounded Supabase gateway/Auth logs, not Worker or whole-app health.
The project-scoped log token expires after seven days and needs separately approved
renewal. No native builds or production changes.
See [qualification and coverage limits](releases/SERVER_SIGNIN_HEALTH_STAGING_2026-12-31.md).

Dev Platform Health now surfaces existing account/profile and submission problem
histories on the overview. Exact-attempt links open expanded evidence; unconfirmed
results, missing recovery and reported recovery remain distinct from service health.
This portal-only source adds no collection, polling or backend writes. These
histories are present in the qualified hosted Staging workspace; production
promotion remains a separate release step.

Account/session and profile-save monitoring is verified in Dev and hosted Staging
after PR #145 / main `343c788`. All PR/main checks and the Staging-only deployment
passed; the previously qualified backend is retained. Live iPhone profile-save and
Android session-renewal failure/recovery updated the Dev histories without refresh.
Hosted employee verification confirmed those histories and automatic reconciliation
with both sections remaining expanded. Edit profile uses one concise uncertain-save
message with the existing explicit retry; validation errors remain visible. This
source/Dev change is not a mobile release. No native builds or production changes.
See the
[monitoring qualification](releases/ACCOUNT_MONITORING_STAGING_2026-12-18.md).

The mobile recovery release **1.0.18 / iOS 111 / Android 38** is distributed from
reviewed main `298f18d`. December 31 checks confirmed the public Apple listing and
Android's existing closed Alpha tester release; Android was not promoted to public
production. Both minimum/latest policies require those versions/builds, with
anonymous/authenticated readback and retained rollback. Store links are unchanged.
The owner confirmed the store-installed iPhone and existing Android tester
launch/session/feed/offline recovery checks, including no update loop. These are
owner-reported checks, distinct from the earlier Staging 67 acceptance.

The first production Sentry review found no matching 1.0.18 issues, but exposure
was limited: one reported user and zero completed sessions in the release view.
Google Play's delayed user-perceived crash/ANR view had no results. Apple's 1.0.18
opt-in crash view showed Not Enough Data, with the available window ending
December 30. Later observation remains an explicit closeout item, not a passing
check. The original stall's
initiating cause remains unconfirmed; tested recovery/offline/error handling is
released without experimental diagnostics or portal monitoring. See the
[distribution and closeout record](releases/MOBILE_RECOVERY_RELEASE_1_0_18_CLOSEOUT.md)
and [historical preparation](releases/MOBILE_RECOVERY_RELEASE_CANDIDATE.md).

Completion investigation is verified in Dev and hosted Staging after PR #134:
bounded affected-record evidence and retained failure/recovery history through
the authorized health cache. Hosted observations advance without Refresh while
the investigation sections stay open. No reward corrections, member changes or
production rollout. All PR/main gates passed; Staging package size remains
508.8 KiB total / 163.0 KiB sign-in within unchanged budgets. Current live evidence
is two matched completions/30 Sparks with no failures; failure/recovery paths were
qualified using isolated tests and a rolled-back Staging rehearsal.
See [investigation qualification and limits](releases/COMPLETION_INVESTIGATION_STAGING_2026-12-18.md).

The approved Staging-only completion/reward monitor is enabled in the existing
health cache. It checks a bounded latest-Doji sample against completion Sparks
receipts and ledger entries, without changing member commands or reward calculations.
Local and rolled-back Staging failure/recovery/permission/rollback tests passed;
the ordinary collector is returning real readings. Signed-in Dev showed 2 confirmed
completions, 2 matched rewards and 30 Sparks; its source timestamp advanced without
reload, navigation or manual refresh. Failure/stale/recovery states passed isolated
tests; no reward failures were introduced into the live member data.
Exact speed-band eligibility, bonuses, XP and failed attempts remain unmeasured.
PR #132 / main `27c3bf8` is deployed and verified in hosted Staging. All four
PR/main gates and the Staging deployment retry passed. Signed-in overview/detail
reads matched Dev; the untouched completion panel and summary timestamps advanced
without refresh. Failure/stale/recovery coverage also passed the exact-package tests.
No native builds or production changes were made. See the
[qualification and coverage limits](releases/COMPLETION_HEALTH_STAGING_2026-12-18.md).

Cleanup explanations and independent readiness/cleanup incident tracking are now
enabled in Staging and connected to employee-login Dev. Database and rolled-back
Staging rehearsals cover failure, unknown/stale observations, recovery, permissions
and retaining rollback; packaged browser tests cover automatic reconciliation.
PR #127 / main `6282358` is deployed and qualified in hosted Staging. Employee
verification confirmed actual cleanup explanations, incident coverage and automatic
source-time updates without refresh. The separately approved Staging monitoring
correction now recognizes report-evidence holds as well as moderation holds,
without double-counting shared holds or suggesting retry dates for held media.
It merged through PR #129 / main `abe5dbc`; hosted employee verification confirmed
the corrected counts, no-refresh source updates and ordinary reload recovery.
Exact reasons for other unclassified pending work are not yet recorded by the worker.
Deletion rules, member behavior, emails and production are unchanged. See the
[incident qualification](releases/PLATFORM_INCIDENTS_STAGING_2026-12-17.md).

Platform Health is qualified in Dev and hosted Staging at PR #125 / main `870eb10`.
Its overview links attention items and service cards
to app issues, delivery, backend attempts, incidents and device reports. Coverage
remains partial: missing/stale readings and deferred work are not an all-clear.
It reuses existing authorized reads and cached summary refresh. The approved
Staging-only readiness/cleanup addition now enriches that cache with latest/next
Doji configuration and bounded media/account cleanup progress. Failure, stale-data
and recovery paths passed isolated database, rolled-back Staging and packaged UI
tests. Hosted employee-session verification confirmed real readings, automatic
source-time updates without refresh and overview-to-detail navigation. All four
PR/main gates and the inspected Staging deployment retry passed. No member behavior
or production changes were made. See the
[monitoring qualification](releases/PLATFORM_PROGRESS_STAGING_2026-12-17.md).
PR #152 resolves the shared workspace header/navigation overflow with standard MUI
temporary navigation below the medium breakpoint. Exact-package checks cover
320–1920 px; hosted visual acceptance was performed at desktop width.

Administration Access and Groups is qualified in employee-login Dev and hosted
Staging at PR #123 / main `4eab59d`. Searchable employee detail pages, group cards
and a two-list membership editor use direct saves without reasons or confirmation
dialogs. Groups remain membership-only: no emails, provider synchronization or
permission inheritance. Actor/time audit receipts remain stored; no fabricated
reason or group-history panel is added. The private SQL update and exact rollback
were qualified separately and installed in Staging only.

All four exact-head PR/main jobs passed. Hosted deployment verification completed
on its second attempt; the first upload succeeded but its immediate entrypoint check
failed. The original failure cause remains unproven and both receipts are retained.
Hosted group creation, add/remove, stale-draft protection and direct access saves
passed. In a real password/MFA test session, removing Moderation cleared the open
report without refreshing while Business remained readable; removing Business
cleared its open record and ended the session automatically. The dedicated employee
has no roles. Gavin/Kedd and member-contract fingerprints are unchanged.

Access and Groups' scoped Staging acceptance is complete, not a production release
or whole-portal qualification. Business overview counts previously returned a read
error although queue/detail reads worked; that remains a separate Business gap.
See the
[access qualification record](releases/EMPLOYEE_ACCESS_STAGING_2026-12-16.md).

Moderation's redesigned employee-login Dev flow is qualified against Staging:
reports, removal requests, submitted Dojis, appeals, requester replies, retained
photo evidence and explicit decision recovery. Fresh employee sign-in restored a
pending action without execution; explicit identical retry committed one decision.
See the [workflow receipt](releases/EMPLOYEE_MODERATION_STAGING_2026-12-14.md),
[recovery receipt](releases/EMPLOYEE_RECOVERY_STAGING_2026-12-15.md) and
[remaining closeout checks](releases/MODERATION_CLOSEOUT_REVIEW_2026-12-13.md).

Hosted Staging serves the redesigned `review.html` workspace, including PR #120's
assignment-aware submitted-Doji status correction, at main `bf5c024`. All four
exact-head PR/main jobs and the protected Staging deployment passed. Signed-in
synthetic report, removal and submitted-Doji commands, retained appeal photos,
reload recovery and cross-tab decision updates passed. The separately approved
bounded employee read correction is installed after offline and rolled-back
qualification. Fresh hosted assignment changed DJ-0062 from Pending review to
In progress in an untouched second-tab table without refreshing; record, owner,
history and available actions matched. Moderation's recorded Staging closeout
checks are complete; this is not production qualification for the whole portal.
See the [hosted acceptance receipt](releases/MODERATION_HOSTED_STAGING_2026-12-16.md).
The package excludes Dev impersonation/mock records and emits **Staging only**,
not a promotable production artifact. Other portal sections remain unfinished.
No mobile, shared runtime, notification or production deployment was included.
The bounded employee-only database read correction preserves member contracts.

The retained mobile action-feedback fixes merged through PR #116, followed by the
shared accessibility-label correction in PR #117. Exact main `e7cea8f` passed all
four quality jobs. The next source-only allocation prepares version 1.0.17,
iOS 110 and Android 37 for protected review; no build or release is authorized.
Shared loading/required-field controls, explicit uncertain-write recovery,
action-specific errors and paused-read feedback remain included. Original word
validation is unchanged; moderation experiments and new backend/portal changes
remain excluded. Staging build 56 does not include the label correction;
replacement-binary acceptance and owner iPhone results remain release gates.
See the [release scope and checks](releases/MOBILE_FEEDBACK_RELEASE_2026-12-09.md).

The Staging-only iOS camera comparison is prepared, not built or device-qualified.
It isolates one native picker workaround difference on reviewed main, using the
existing Expo direct-install identity. Collection is off; builds and diagnostic
capture require separate owner approval. It does not establish the iPhone hang's
cause or change production. See the [comparison record](releases/IOS_CAMERA_COMPARISON_2026-12-07.md).

Android 1.0.16/code 36 is allocated for the owner's approved closed-Alpha release;
it is not yet built or submitted. PR #114 retains all release gates. Required Expo
57 patch alignment moves the source to 57.0.34; its three guarded Android fetch
sources match the previously qualified hashes. Release-native requalification
passed 136 fault checks plus full-app Staging reconnect/background acceptance;
the approved local tooling dependency repair passes its security audit and runtime
regression, with fresh exact-head CI still required.
Separately approved web security patch alignment and the automatic
admin-Staging pipeline do not authorize production web/backend deployment.
See the [December 2 preparation record](releases/ANDROID_NETWORK_RELEASE_2026-12-02.md).

Local mobile incident fixes are not released: post/poll content validation uses
typed rejections with pre-upload stage context; badge catalogue reads participate
in lifecycle cancellation/recovery without refetching successful Infinity caches.
Read diagnostics retain lifecycle/network changes for each retry attempt. These
changes do not establish the cause of every production network stall; native
Staging qualification and a separately authorized release remain required.
The [December 1 investigation](releases/MOBILE_NETWORK_STALLS_2026-12-01.md) records
an exactly correlated fast origin response, Dev-against-Staging recovery checks,
and a release-native buffered-body defect matched to production Android 35's
compiled transport. The guarded upstream Android repair passed two local release
fault runs (72 checks) and full-app profile/catalogue, background/resume and
offline/reconnect checks against Staging on the emulator. A second release-native
control reproduced repeated before-header stalls through reuse of a blackholed
HTTP/2 connection. Cancel-triggered idle-pool recovery passed the simple comparison
and two concurrent fault runs; full candidate qualification is recorded in the
same investigation. Physical Samsung incident attribution remains unproven;
these source changes are not deployed to production.

The approved production notification backend is deployed and enabled at reviewed
source `7c7b9e0`: grouped own-post comments and late-friend participation, trailing
batches, and exact seen/dismissed-source filtering. Relay version 77 is an isolated
notification-only package retaining production's existing email/business behavior;
do not replace it with main's unfiltered relay closure. All 13 runtime files matched,
17 other functions and all 53 configuration digests were unchanged. Seven platform
metadata timestamps refreshed during deployment; no secret values changed.
The additive contributor read and valid concurrent lookup index are also installed.
All 407 unrelated public contracts, existing grants/policies/triggers/indexes and
profile/preference fingerprints passed verification. Delivery enabled prospectively
at November 17 03:34 UTC, with no backfill or production test sends. Final checks
found zero lock waits, overdue work or nearby Dojis. Worker, auth, timing, rewards,
monitoring and provider credentials were not changed. Retaining rollback is private;
see the [production backend receipt](releases/README.md#november-17-production-notification-backend).

The approved production 1.0.15 pair uses that exact source: iOS 109 and Android 35
passed native artifact/signing/source-map verification. Apple shows Waiting for
Review with manual release retained. Google shows Changes in review for closed
Alpha release 25 at 100% rollout, with automated quick checks still running at
submission. Neither status establishes approval or availability. Production
bindings/signing, both explicit configuration checks, the 425-file upload archive
and main CI `43959663009` passed before dispatch.
The owner authorized at most $3 additional EAS usage for this pair; no automatic
retry or new audience is authorized. Both store submissions are complete; approval
and installed production-device acceptance remain pending. Existing availability
and minimum-version policy remain 1.0.14 / iOS 108 / Android 34.
The dated preparation notes below are historical
and do not supersede this deployed-backend/native-release-in-progress status.

Combined source acceptance includes the contributor spotlight/round-timer design,
Android keyboard-safe comments, exact-post comment counts and native-alert
navigation. The owner reaffirmed iPhone design acceptance and confirmed grouped
in-app comments on iPhone Staging 12. Android Staging 14 retained its session and
passed the contributor screen, grouped-comment exact-post navigation and late-friend
alert navigation; physical Android performance remains unqualified. Installed iPhone
Staging 12 does not contain the later Android navigation/comment-count corrections.

Hosted Staging qualified single, follow-up and burst comment/late-friend alerts,
default-on preferences with saved opt-outs, seen/dismissed-source exclusion and
retaining rollback. The narrow Staging registration fix allowed the owner's installed
iPhone to register. Provider credentials remain isolated to the Staging app/project;
egress is restricted to approved test-device hashes. Test allowlist/preference
changes were restored after qualification. Dev/preview delivery remains off.
See the [Staging acceptance record](releases/README.md#november-15-staging-comment-alert-acceptance)
and [release checklist](releases/README.md#november-16-production-mobile-release-queue).

Worker/email, portal and monitoring follow-ups retain separate readiness and
deployment boundaries. Main's complete relay includes unrelated business/email
changes and is not the production notification-only artifact. Source merged does
not mean every service is deployed; use the exact boundary's retained receipt.

The approved production social backend is installed and qualified. Feed ordering,
public-name search, comment pages/reply counts and first-responder reads match the
Staging contracts; all three lookup indexes are valid. The explicit member-only
grants remove inherited service-role execution without changing global defaults.
First-Doji badges and Sparks v2 were enabled prospectively on November 12 at
05:19 UTC. Existing balances, ledger, profiles, policies and unrelated contracts
were unchanged; no historical backfill ran. Auth, timing, push, Worker and monitoring
were not deployed. Exact receipts and retaining rollback are private; see the
[production receipt](releases/README.md#november-12-production-backend-qualification).
Do not replay completed installation or activation phases.

PR #91 merged as `b2c57a4`; main run `43158852439` passed all four quality jobs.
Automatic admin-staging `43160984674` passed its plan and skipped package/deploy.
The first production native launch stopped during local Expo configuration before
any cloud job or credit use. Explicit local production selection subsequently passed
both platform configuration checks. The owner approved one corrected launch;
production builds 1.0.14 / iOS 108 / Android 34 use exact main `b2c57a4`.
iOS 108 passed artifact/configuration/source-map checks and TestFlight distribution,
then the separately approved public review. The US App Store listing showed version
1.0.14 on November 13 Mountain time. Android 34 passed bundle/signature/binding and
source-map checks; after owner upload, Google Play closed Alpha release 24 was
verified available at 100% rollout to the existing six-person tester list. Android
is not a public Play production-track release. Earlier upload/submission blockers
are resolved; no replacement build or submission credential was created.
Production minimum/latest policy now requires iOS 1.0.14/108 and Android 1.0.14/34.
Each platform-only update preserved the other row and passed anonymous/authenticated
RPC readback. The required prompt appears on the next successful policy fetch,
not as a silent install or an immediate push to already-open/offline apps. See the
[distribution and policy receipt](releases/README.md#november-14-production-distribution-and-repository-closeout).

Production social-release preparation now permits comments v2 and first-Doji reads
only with the complete production environment/channel/database binding; existing
Development/Staging bindings remain unchanged. The production preinstall guard
requires that explicit channel. The database dependencies and exact-head/main CI
are qualified; native distribution remains separate from backend deployment.
Store counters and included credit were checked before the approved pair launched.
The initial approval covered one build per platform and the existing beta audiences;
the owner subsequently approved public Apple review and each minimum-version change.
Rewards are prospective; auth, timing, push, Worker and monitoring are excluded.
The released native version is 1.0.14 / iOS 108 / Android 34. Store availability
above was verified separately from build completion.

Reviewed main is the release source authority. The primary development checkout
currently preserves uncommitted contributor-design work on an older branch; do
not overwrite it or treat it as the combined release candidate. Its earlier mixed
48-file working state is retained in a named local Git stash, not merged over newer
source. Four older staging receipt PRs are consolidated in the release index;
their original diffs remain evidence. PR #45's admin-only presentation update
distinguishes server publication target misses from confirmed phone outcomes and
shows the existing timing targets beside history measurements. It changes no
thresholds, reads or delivery behavior; hosted releases remain separately gated.
Unreleased Worker/email notification changes are preserved, not
deployed or silently included in this mobile release. Physical Android performance,
large-thread native memory and complete workflow-health coverage remain unqualified.

Dependency source is aligned to Expo 57.0.33 through PR #93 (`af6646a`), with
the matching Constants, Linking and Router patches. The Android diagnostics guard
retains its exact native-source hash and accepts only the reviewed SDK version.
This source update does not rebuild the released 1.0.14 binaries or change production.
See the [compatibility qualification](releases/README.md#november-14-expo-compatibility-qualification).

## Retained qualification history

The dated preparation states below describe earlier boundaries, not instructions
to repeat work. The current production status above and linked release receipts
supersede earlier holds for this release.

Staging build 9 is installed on the owner's iPhone and Android emulator from
`a95ca7b`, after PR #87 and exact-main quality checks passed. Both retained their
accounts and opened the feed. The owner confirmed the submission correction in
iPhone Dev: no false empty message after posting. Android Staging build 9 subsequently
submitted the approved synthetic answer once and returned to its visible post and
unlocked feed; snapshots did not establish frame-by-frame latency. The owner also
confirmed an installed iPhone Staging build 9 submission showed the post without
the false empty message. Physical Android performance remains unqualified. Production
builds/distribution remain held. See the [candidate and backend gates](releases/README.md#november-11-mobile-staging-build-9-and-production-gates),
which supersede older source-preparation labels below for the packaged candidate.

The feed cursor-order overlay is installed and qualified in Staging only, after
PR #88 and exact-main checks passed at `f8694ef`. Final hydrated JSON retains
descending `(created_at, id)` order, not timestamp alone. Twelve authenticated
Everyone/Friends traversals passed with three existing synthetic posts temporarily
tied inside a rolled-back transaction. Original post rows, permissions and unrelated
contracts were unchanged; private exact-function rollback is retained. The isolated
101-post regression also covers visibility and rollback, not production-scale load.
Production installation remains gated; see the linked release record above.

The next mobile Staging candidate includes the tested Dev follow-ups: immediate
actor-local comment rows, cleared composer/keyboard dismissal and one-time reveal
of a newly posted root; confirmed poll unlock with loading instead of a false empty
feed and full Other text; silent profile-setting saves with failure recovery; and
the first-to-Doji card, medal and lifetime progress. The card permits only exact
Staging bindings on development/staging channels and stays off in production.
This is source preparation, not an installed artifact or hosted economy activation.
Exact-head PR/main checks, backend readback, build approval/credit checks and new
iPhone/Android Staging acceptance remain required. Existing installed builds stay.

[Sparks economy v2](SPARKS_ECONOMY.md) is default-off source preparation only:
20/17/13/10 timed completion rewards, +5 canonical first-place bonus, existing
3/2 social rewards capped at 5 per occurrence, and 10× newly reached levels.
It replaces overlapping post/vote and direct friendship payouts prospectively;
private fences prevent duplicates, and rollback retains balances and history.
The derived-level trigger also handles XP-driven level changes. Exact-head CI,
aggregate balance review and separately approved Staging activation remain gates;
this source preparation changes no hosted rewards, prices, XP, timing or builds.

The first-Doji backend dependency is recorded as enabled in Staging for occurrences
starting after 2026-11-11 05:41:42 UTC, with no historical backfill. Its canonical
ledger and 1/10/25/100 lifetime tiers have isolated concurrency/permission/retaining
rollback tests. Private hosted qualification evidence is retained outside Git under
`2026-11-10-first-doji-badges`; this is recorded evidence, not a fresh live probe.
Production remains gated. Mobile card/icon/progress is included in the next Staging
source candidate above; it has not been packaged into an installed build yet.

The reply-count correction is installed and read-qualified in Staging only: the v2 projection supplies
an exact audience/visibility-filtered count for `View X replies`, independently of
the replies loaded on the phone. The prior server/rollback retains its unnumbered
label rather than inventing a total. Initial comments use a centered spinner;
heart reconciliation keeps loaded content interactive without refresh spinners,
and failed hearts surface feedback. All exact-head checks passed at `58c3ccd`.
The approved SQL readback matched, with 680 unrelated function/grant contracts,
policies, triggers and indexes unchanged; private preflight/rollback/read evidence
is retained under the November 10 staging reply-count record outside Git.
Hosted Everyone/Friends pages, retained-row refresh and inline reply reads matched
visibility-filtered counts. Android hot-reload Dev displayed numbered reply labels
and expanded replies inline. Owner iPhone interaction/smoothness acceptance remains
pending; installed Staging build 7 and production are unchanged.

The comment paging SQL/index is installed and read-qualified in Staging only;
existing reads/writes remain unchanged. Private installation/rollback evidence is
retained outside Git under the November 9 comment-pages staging record. The owned
offline database tests 100K comments, bidirectional cursors, permissions and index
plans; this does not establish native or hosted 100K performance.
The candidate native adapter preserves one newest-first list with multiple inline
reply threads and no Show latest control. The owner requested retained loaded roots:
the follow-up appends older 20-root pages without evicting earlier roots, removes
upward root paging and keeps three 10-reply pages per expanded thread. Refresh reads
at most three visible root pages; invalidated offscreen pages reconcile their IDs
on return, without clearing the loaded list or replaying page cursors. Native views
are virtualized, but retained data grows with visited roots until sheet closure;
native large-thread memory/scroll acceptance remains unqualified.
Offscreen reply observers stop reads; closing/removing a thread discards its cache.
Head refresh is fenced against scroll
movement; confirmed hearts/edits remain row-local. Activation requires the exact
Staging backend and development/staging release channel; production keeps the old
reader. Android Dev verified the 121-comment fixture opens newest-first, expands
inline and pages down/back to the newest roots. This is functional acceptance, not
a frame-rate benchmark. The owner accepted the inline iPhone Dev layout, then
clarified that upward scrolling must use all loaded root pages. The separate
backtrack-cache prototype was withdrawn, not released. Installed Staging build 7
is unchanged. Exact-head CI,
iPhone/Android frame qualification and owner acceptance remain required.

The Staging build 7 follow-up is source-only: comment roots now match descending
keyset pagination, unchanged rows are memoized, and the loading footer retains its
height. Loading-time follow-up prepares one page ahead of the viewport and restores
the native list's default render window; fast-scroll device acceptance is pending.
Request-list and notification Accept/Decline controls are row-owned;
confirmed responses update current caches without whole-list rollback. Synthetic
pagination/concurrency tests do not qualify native scrolling. Exact-head CI and
iOS/Android acceptance remain required; production builds and search SQL are held.

Profile action-bar follow-up is source-only after the owner's Staging build 6 report:
resolved labels/menu survive background read errors with commands disabled and
explicit retry; friendship/privacy prefetch also runs on cached-profile entry.
Unknown actions use a fixed-size loading button rather than the gray placeholder.
Exact-head CI and a new native staging artifact/device check remain required;
existing installed builds and production are unchanged by this correction.
Locked text-only task/format cards also have a source-only text-shaped preview;
photo/poll and media-required previews retain their existing presentation. Native
visual acceptance remains required; no hidden content is fetched for placeholders.

Social feedback follow-up is source preparation, not installed in Staging build 5:
comment/poll-answer heart read ordering and targeted rollback, viewer-keyed profile
warming and identity-safe friendship actions, plus public-name search and local
query history. The search client/SQL work was not included in PR #77/build 5.
The isolated SQL fixture verifies search, permissions, indexing and exact rollback;
hosted search installation, exact-head CI and new iOS/Android builds remain gated.
Native smoothness and performance are not established by synthetic race tests.
No production change is included in this follow-up.

Feed smoothness follow-up is source preparation, not deployed: mounted image
retention with two-card lookahead, stale-reaction read fencing and adjacent
authorized feed warming (including a just-confirmed own post). Native scroll/reopen,
rapid reaction and post-to-tab-switch acceptance on both platforms remains required;
synthetic races cannot establish frame-time or network performance. Staging's
Free-tier image transformation difference remains explicit. Production is unchanged.

Mobile performance hardening is source preparation, not deployed. Query-family
refresh scheduling now isolates unrelated in-flight waits while retaining hint
coalescing, per-query single-flight reads and teardown fencing. Disk restoration
waits for the accepted account and discards reads spanning an identity change,
including a switch back to the original account. New head-post media preparation
has a per-feed native-work limit, arrival-time fallback and identity/removal fences.
Profile-setting recovery preserves uncertain patches/keys across navigation and
fences account changes; failed theme ownership reads no longer trigger corrections.
These changes still require exact-head CI and release-build staging qualification.
The performance targets and device/request acceptance matrix are in
[test qualification](TEST_SUITE_HANDOFF.md#mobile-performance-qualification).
Real-device baselines, remaining request/media fixes, exact-head CI and staging
artifact qualification remain pending; no production performance claim follows
from the synthetic regressions.

Mobile staging configuration is merged; Android and iPhone artifacts exist, but native
workflow qualification is unfinished:
distinct Development/Staging identities and schemes, staging-only binding checks,
environment-aware Android diagnostics, and default-off staging push/reporting.
Production app config is preserved. The isolated Firebase Spark Android clients,
Apple development/staging App IDs and main-only GitHub approval environment now exist. EAS
development/preview client destinations were verified; production values remain
unchanged. The approved organization-wide Sentry upload token is stored as an EAS
secret only in development/preview. Android Staging build 2 from `7513c6d` is
installed on the emulator; its identity/signature matched and cold startup passed
with Metro stopped. Staging source-map uploads passed on both platforms; captured
device-error symbolication and broader workflow qualification remain pending. No push-provider credential
was created. Separate Android development/staging
signing keys are now bound in EAS; production signing metadata is unchanged.
The approved API 36 Google Play emulator has both Doji Dev and Doji Staging installed.
Local compilation passed with JDK 17 and software graphics; Doji Dev loads through
loopback Metro and reaches sign-in. Local corrections use typed tab destinations
for appearance/shop fallback and friend-accepted routing; full typechecking now
passes with generated Expo routes present. Profile setup maps the known consent
rejection to safe actionable copy and distinguishes a confirmed save from failed
follow-up loading. These corrections merged in PR #55 as `03a050d` after all
exact-head checks passed. PR #56's local-development launcher merged as `7513c6d`;
main quality run `42169655623` passed all four jobs and the exact-source cloud
candidate check passed. The owner's `D:/ChallengeApp/DoIt` checkout follows
reviewed main, preserving unrelated edits and the recovery stash. Cloud builds use
a separate clean checkout, not those edits.
The local-only launcher `npm run dev:mobile` uses external staging client settings;
`--lan` serves the owner's iPhone and emulator. Android save/Fast Refresh and restoration
were visually verified without reload; the owner confirmed the same change and
restoration on the physical iPhone. The obsolete generated production-identity
Android directory is retained intact outside the repo at
`D:/ChallengeApp/DoIt-android-preserved-20261105`; no production build was changed.
iPhone Dev build 1 and Staging build 2 completed from `7513c6d`. Their embedded
profiles permit only the owner's confirmed iPhone, not the TestFlight tester group.
The owner installed both and confirmed repeated Staging startup with Metro stopped.
Installation/startup and Dev Fast Refresh passed; subsequent account/photo acceptance
and its countdown defect are recorded below.
All three separately approved builds completed within included credits ($5 total,
$33 remaining at the final read). No build retry or production release occurred.
See the [build and device receipt](releases/README.md#november-6-mobile-development-and-staging-builds).
The backend-created `mobile-one@test.invalid` lacked signup consent and profile
creation correctly rejected it. At the owner's request, that exact Auth identity
was deleted (absence verified), and only Doji Dev's emulator data was cleared.
There was no profile or owned media; `mobile-two@test.invalid` and baseline fixtures
were preserved. Staging signup now accepts ordinary test email addresses without
email confirmation, matching the verified production signup settings. The owner
confirmed normal signup works in the installed iPhone Staging app after the
November 6 correction. Before User Created calls the original minimum-age hook
directly; the obsolete alias wrapper is retained but unbound. Age/legal function
definitions and grants, all other Auth settings and production were unchanged.
Use normal in-app signup and atomic profile creation, not fabricated consent or
another Auth-only fixture. The owner confirmed signup/profile creation, session
restoration and sign-out/sign-in on iPhone and Android Staging. A staging-wide photo
Doji produced one post/completion and 50 XP per account, then closed naturally after
600 seconds. The iPhone reported a stuck 10:00 display. PR #58 merged the full
deadline display and signup-day grace correction as `906006d`; main quality run
`42284145134` passed all four jobs. The separately approved trigger-only correction
is deployed in staging, with 13 hosted rollback-fixture assertions passing and
unchanged unrelated contracts. No regression-fixture accounts/events remain.
Staging build 3 completed on both platforms from that exact source; signatures,
staging identities and Sentry uploads passed. The owner confirmed iPhone startup
and retained session; Android update/startup retained its account and feed.
The pair used $3 of included credits ($30 remaining at readback), with existing
signing; push/reporting remain off. Production is unchanged.
In the build 3 regression, the owner confirmed the iPhone pre-live countdown
decreased and caught up after background return without reload, and reported the
Android countdown working. Natural activation/600-second close preserved both
signup-day deadlines. The first-day banner correctly has no timer. In response
to the final in-challenge countdown/background-return check, the owner confirmed
everything looked good, closing this countdown acceptance. See the
[device test and correction scope](releases/README.md#november-6-mobile-doji-acceptance-and-deadline-preparation).
Email-change/recovery recipient safety is still unqualified; do not test those
mail paths with arbitrary destinations. See the [configuration receipt](releases/README.md#november-6-staging-signup-parity-correction).
The signed-in Resend check confirmed available Free allowance with pay-as-you-go
off. The separately approved sending-only staging Auth key was created and saved
in staging Supabase SMTP; its stored-password state and smtp.resend.com:465 were
verified. Signup auto-confirmation requires no confirmation mail. Other Auth mail
delivery is not qualified by the successful signup.
Passwords/signing backups and the removal receipt are restricted outside Git.
Native onboarding and workflow acceptance are not established by API tests.
A read-only exact-main quality preflight does not authorize cloud builds. The
protected build runner, hosted parity and remaining workflow acceptance remain gated. Staging's
Free-tier media path has transforms off and is not production transform parity.
See the [dependency and release checklist](MOBILE_STAGING.md).

Monitoring follow-up is in local preparation, not deployed: bounded provider
acknowledgements and persisted notification attempts distinguish accepted,
suppressed, disabled, rejected and unconfirmed outcomes. Acceptance is not inbox
delivery. Uncertain sends retain their deduplication claim; there is no automatic
resend.

Additional monitoring preparation merged in PR #46 as `6871182` after exact-head
application, coverage, database, web-migration and security checks passed. Its separately approved
staging Worker/SQL/Edge reporting path is enabled and verified at `6632592` after
the workerd transport correction passed all four CI jobs and security. See the
[acceptance and rollback](releases/README.md#november-4-staging-monitor-reporting).
Staging employee/development read bridges and runtimes are installed and verified;
their history/device-read flags are enabled. Staging Edge/SQL mobile capture is now
enabled for approved December 17 device qualification; explicit Dev opt-in is required.
The deployed reporting package matches reviewed main `64d4c86`. Both platforms'
real read counts reached employee-login Dev. Offline photo failure, explicit retry
and feed display passed on the owner's iPhone and Android emulator, with one
completed photo post per account. Android upload failure/recovery, submission and
feed-render counts reached Staging. The owner accepted device testing as complete;
the iPhone follow-up batch and separate offline feed check remain evidence limits,
not proven passes. No new builds or production changes. See
[device acceptance and limits](releases/DEVICE_REPORTING_STAGING_2026-12-17.md).
The December 18 approved Staging follow-up installs acknowledged diagnostic
delivery and bounded submission failure/recovery history. Dev visibly receives
fresh iPhone and Android failures without refreshing. A controlled Android retry
also updated the open history through upload, submission and feed recovery.
The approved 24-hour device outbox passed Android process-stop/restart checks
both before delivery and after successful posting. A fresh physical iPhone
failure/retry/restart also delivered upload, submission and feed recovery. Both
histories updated the already-open Dev portal without refreshing; each synthetic
account has exactly one completed post. The original discarded iPhone batch is
not recoverable. PR #136 merged as `91796a7`; all four PR/main checks passed and
hosted Staging deployed through run `50374421280`. Signed-in hosted acceptance
confirmed both recovery histories and automatic reading updates while their
details remained expanded. Member contracts/policies remain unchanged; no
production deployment or native build occurred. See
[qualification and limits](releases/SUBMISSION_REPORTING_STAGING_2026-12-18.md).
The earlier hosted real-Auth qualification below is historical endpoint evidence.
Two synthetic accounts exercised all 60 platform/category pairs, identical replay,
rate limiting and unauthorized/malformed rejection. The bounded server projection
matched those counts. Temporary Email sign-in and Edge/SQL capture were restored off;
public signup/anonymous sign-in stayed off. Accounts and synthetic counts were removed,
with original identities/contracts and unrelated code/secret digests verified unchanged.
This is endpoint acceptance, not a physical-device or enabled-count portal check; see the
[ingestion receipt](releases/README.md#november-5-staging-mobile-ingestion-qualification).
PR #47's safe release-stage diagnostics merged
as `8249743`; main CI and automatic staging run `41963922156` passed. Exact package,
public identity and rollback receipt matched, and signed-in timestamps advanced
naturally. This clears the current staging release gate without establishing the
cause of earlier run `41953768497`'s post-upload failure. Do not rerun or promote
that historical failed run. See the [current receipt](releases/README.md#november-4-staging-sentry-history).
The default-off Worker writer now
connects fixed observations to retained incident history through a protected Edge
route; reporting never retries or changes alert admission. A separate employee
Operations/MFA bridge returns the latest 25 incidents in cached-health detail when
`monitorHistoryEnabled` is enabled. Its server boundary projects only fixed incident
fields and rejects duplicate monitors, inconsistent outcomes and invalid timelines;
disabled capture does not expose retained rows. The local staging-persona bridge and bounded
Monitor incidents view are connected in source, with disabled/unavailable/stale
states, source timestamps and superseded-versus-recovered outcomes. They reuse
the existing health read/reconciliation, with no extra polling or provider calls.
Synthetic SQL tests cover replay/order, permissions, transitions,
bounded pages and retaining rollback, including the employee bridge after all 291
migrations; local parity tests cover revoked credentials and retaining rollback.
Browser tests cover pagination, permissions and in-place expiry without requests.
Backend evidence/coverage tabs share the existing deferred bundle; package limits
remain unchanged and pass. The prior history preparation passed all 17 coverage gates (4,956
Jest tests, 63 boundary suites, 845 browser checks; one browser check skipped),
331 web unit tests and 11 Operations browser checks. These are worktree results,
not isolated-commit CI or hosted acceptance. The one-shot `scripts/monitor-check.mts`
probe uses a separate read-only secret and fails on stale/missing reports, bad
clocks and transport failures. The HTTP endpoint now applies the same freshness
policy, returning 503 for stale, missing, disabled or unhealthy evidence. Sentry
monitor `10858429` is now enabled for staging with natural authenticated HTTP 200
checks. Support supplied a free seat while correcting its entitlement bug; billing
shows no added spend, with the temporary credit ending November 28. Recheck that
entitlement before expiry; no paid replacement is authorized. The approved
assertion-only drills recovered automatically and owner-only alert `6292687`
recorded four triggers. Gmail verification found only recovery notices at 18:51
and 21:11 Mountain, one per drill. Sentry support confirmed on November 5 that both
failure emails were queued, then intentionally filtered after recovery before
provider handoff. The owner accepted this designed behavior and closed the
investigation; no threshold changes or further drills are required. Short incidents
can therefore have retained history and a recovery email without a failure email.
See the [support closeout](releases/README.md#november-5-sentry-notification-closeout).
The staging read key was rotated and the old key rejected.
Production changes and extra spending remain excluded. The separately approved
Worker reporting path is deployed and natural staging observations advanced
without manual collection; invalid credentials/methods were rejected and existing
database contracts, ten Edge code hashes and 33 secret digests were preserved.
Manual redirects retain 204-only acceptance; the real-workerd regression is required
in CI. This is staging backend acceptance, not complete health or alert delivery.

Mobile counters cover submission/upload/receipt/feed phases and fixed profile,
Doji, feed, social and economy read attempts. They are memory-only, account-fenced,
capped and excluded from Sentry context; retries do not multiply read completions.
Avatar upload outcomes and default-off foreground batch transport/ingestion are
prepared. The independent mobile Edge package verifies the project member bearer;
private SQL validates fixed counts, replay/admission fences and bounded hourly
storage. The prepared Operations/MFA and staging-persona read bridges project at
most 60 device categories across 24 receipt-hour buckets. The Device reports tab
shares existing health reconciliation, separates disabled/unavailable/empty/stale
reads, and labels capped counts without inventing success rates or unique-user totals.
`mobileWorkflowReadsEnabled` and the development read flag default off, independently
of ingestion and binary gates. Synthetic endpoint, lifecycle and SQL/retaining-rollback
tests and exact-head CI passed. Staging SQL/read-runtime acceptance passed with
synthetic fixtures rolled back, unchanged prior contracts and no residual fixture
identities or count rows. Hosted incident timestamps advanced without refresh and
the session persisted; Device reports correctly showed disabled capture. Sentry's
external checks now populate independent-monitor history in staging through PR #48's
tested importer, merged as `ac19f50`. Source timestamps advanced naturally and the
hosted view changed to measured checks passed. The second assertion-only drill
produced retained failure history and recovery at 21:11:44 Mountain; fresh healthy
reports did not erase that incident. Its display labels describe a failed check
without claiming the monitor stopped reporting. Mobile capture, ingestion and
binary release are still gated.
The local ingestion qualification now composes the real HTTP handler, private SQL
and employee projection across all 60 fixed platform/category pairs, with duplicate,
rate, authorization and retaining-disable checks. It runs in the existing isolated
database CI job; synthetic authentication does not qualify hosted ingestion or a
mobile binary. The EAS development/staging/preview profiles now select isolated
staging bindings, but no native artifact is qualified by that source change.
The mobile preinstall guard now rejects enabled reporting with mixed database,
command/read gateway or app-environment bindings, including non-production profiles.
It changes no default flags and does not itself qualify a staging mobile build.
The enabled staging importer reuses the existing collector with a two-second total
budget, two exact provider reads and at most five ordered observation writes. It
retains provider check IDs/timestamps, rejects mixed environments and schema drift,
and never turns a successful fetch or missing result into fresh health. Its Edge
gate defaults off and rejects production. The existing issue-read token receives
HTTP 403 for check results; the approved separate Alerts: Read integration is created
and its credential is installed only in protected staging Edge configuration. Live read-only
configuration verification matched the staging project, endpoint and environment.
Checks with empty environment labels require that exact verified monitor binding;
missing or conflicting configuration fails closed. No SQL, Worker, timer or
alert-routing change is part of this importer.
Auth outcomes, authoritative answer/reward evidence, complete storage
inventory and phone-delivery evidence remain unfinished.
The service-only `inspect_doji_readiness_v1` probe checks
one exact occurrence: poll options, a live poll's shared card and server window
consistency. Missing scheduling-time cards are expected, not failures. It performs
no activation, repair or member write and has bounded option reads. Staging's
`platform_progress_v1` connects latest/next occurrence selection, cached portal
presentation and hosted qualification; see the December 17 qualification above.
This proves bounded configuration checks, not participation or reward success.
These preparations do not establish complete health coverage. Production flags,
mobile artifacts, services, spending and real sends remain unchanged.

Cached admin health and its employee-session correction are merged and deployed
to staging through PRs #39/#40; required PR/main checks and automatic Pages releases
passed. SQL/runtime readback matched. Fresh hosted sign-in, two natural update
cycles, global status outside Operations and browser-offline recovery passed
without reload or reauthentication. Old health broadcasts/signing are disabled.
Exact release/rollback and acceptance evidence is in the
[staging receipt](releases/README.md#november-3-staging-cached-health).
The default-off `employee_health_snapshot_v1` cache and collector sidecar provide
one bounded delivery/workflow observation, fixed source
timestamps, permission-checked summary/detail reads and retaining rollback. They
are connected in source to employee HTTP/local impersonation and a portal-wide
cached status chip and Operations reads. Staging database/local/UI/runtime gates are on;
production cache SQL, collector and employee runtime are deployed and verified;
production Pages is deployed at `9bf78fe` with cached reads enabled and broadcasts
disabled. Production natural updates, global status, persistent session and browser
Offline/recovery passed; see the
[production receipt](releases/README.md#november-3-production-cached-health).
Local tests cover permissions, revocation, idle expiry, cache rollback and visible/online
refresh, including recovery after a failed first read. The full offline coverage
run passed all 17 thresholds (4,949 Jest tests, 61 boundary suites and 845 browser
checks). Final release packaging passes the unchanged bundle-size budgets, including
two source-SHA builds with identical assets and both packaged browser checks.
Hosted sign-in and natural automatic updates passed. Sentry retains its
bounded, per-runtime on-demand cache, not a new background collector. Durable incident history/reconciliation,
missing workflow measurements and independent monitor heartbeat remain unfinished.
The owner requires no additional spending; production health broadcasts
are not approved. Preserve the staging-qualified, broadcast-free cache design.
Production package policy selects cached health with broadcasts disabled. Pages
promotion does not install its separately qualified SQL/runtime prerequisites.
The release guard pins the reviewed predecessor's source, deployment and full
flag set; unrelated drift remains an error. The corrected protected promotion
succeeded after exact-head PR/main checks and hosted staging acceptance.

Admin health reliability source merged in PR #35 (`19edbda`): the bounded Sentry
read now distinguishes provider timeout/HTTP/network/invalid-response failures,
does not fabricate observation times, and supports explicit recovery. React adds
manual/stale-tab refresh and a server-authorized health-event listener without
polling. Provider, browser and isolated database checks passed. Staging's additive
SQL, employee/development runtimes and health gates were deployed to staging;
that release did not change production. The November 2 Pages release deployed
`36dcafa` through the normal staging pipeline;
signed-in Operations advanced across two natural collector cycles without refresh.
The additional workflow measurements listed below remain unfinished. This is not
complete platform-health coverage.
Automatic-update qualification must leave Operations open across multiple real
collector cycles and verify new timestamps without clicks, disconnect/reattach
recovery and denied access. Staging's existing health check runs once a minute;
November 3 replaces its health broadcasts with cached reads at no additional spend.
Real email/push remain disabled. The earlier event-based automatic updates
passed across real collector cycles locally and on hosted staging. Synthetic
reconnect/permission checks passed. The replacement cache passed a hosted Chrome
network-offline/recovery drill November 3; physical device/network faults were not simulated.
See the [staging release and rollback](releases/README.md#november-2-staging-automatic-health-updates).

October 25 poll incident: the missing community card was repaired; real submissions
resumed. The approved activation-function fix is live and passed 147 isolated
database assertions, including reproduction, voting, retry credit and permissions.
The separately approved recovery window ran through 17:27:31 UTC (11:27:31 AM Mountain);
seven missed participants reopened, five completed votes preserved, no extra push.
Source migration `20261025172000_create_poll_post_at_activation.sql` records the fix;
its production application was targeted, not a bulk migration push or ledger replay.
See [incident and rollback evidence](releases/README.md#october-25-poll-activation-incident).

The October 24 replacement Doji's one-occurrence participation exception expired
October 25 at 06:00 UTC (midnight Mountain Time). Seven deployed function bodies
retain occurrence-specific overrides; restoration needs a separate reviewed release.
See the [correction and rollback record](releases/README.md#october-24-doji-correction).

October 25: phase-specific, bounded operational-health reads are live in Worker
`5d44589a-b0c0-4734-bfaf-08afccada948`; the gateway fix, settings and five Durable
Objects are preserved. Rollback is `94343e0b-1447-495b-98c8-1db492864abe`.
Mobile 1.0.12 contains native disconnected foreground authorization renewal/cancellation
fencing. Both builds completed with Sentry source-map upload evidence; iOS 106 is
available to the six existing TestFlight testers. Android 32 was submitted for
existing closed Alpha review; Google shows “Changes in review” with quick checks
still running, not yet approved or available to testers.
Neither is device-accepted. Admin staging deployed reviewed main
`1886ab0` after all four quality gates passed; production admin was not promoted.
See the [release receipt](releases/README.md#october-25-alert-recovery).
Sentry `REACT-NATIVE-2M` showed an iOS 1.0.10 background/resume provider timeout
while submission/feed reads succeeded; it does not establish the older Android
504 root cause. Supabase staging was `ACTIVE_HEALTHY` when rechecked October 24.

| Surface | Recorded state | Boundary |
| --- | --- | --- |
| Member app | Owner reports iOS 1.0.10 and Android 1.0.11 (31) in use; Android signup retry succeeded | Older 1.0.9 / pending-1.0.10 records are historical, not current store status |
| Mobile source | Expo 57.0.32 patch alignment in source; historical alert-recovery builds recorded above | No new mobile artifact or device qualification from the dependency update |
| Update policy | Owner requested Android 1.0.11 / iOS 1.0.10 minimums | Live policy and store availability were not rechecked in this admin release; do not replay October 7 enforcement |
| Admin production | React/Vite/MUI, employee WorkOS + MFA; sign-out recovery recorded as runtime v24 | Member Supabase Auth and mobile sessions are separate |
| Admin staging | Same frontend; shared employee identity, separate WorkOS application, database, sessions and grants | Hosted login/MFA and representative workflows verified; local impersonation is not shipped to hosted sites |
| Business | Owned React/MUI login, independent WorkOS realm; owner completed application, approval, QR MFA, branding and workspace | Test account retained; public admission, campaigns/billing and realtime remain gated |
| Business email | Branded renderer/runtime deployed | Automatic capture/sending/wakeup remain off; no uncertain-mail auto-resend |
| Public site | Next.js static export with retained legal/safety controllers | No Next server; safety uses its own private receipt/status contracts |
| Shared email branding | Shared/employee renderer changes prepared | Shared/member deployment and provider-owned templates remain separate |
| Health | Bounded cached delivery/workflow and Sentry reads enabled in staging and production | Health broadcasts off; seven workflow gaps remain; not whole-platform uptime or crash-free-session measurement |

The [mobile build record](releases/MOBILE_RECOVERY_BUILDS_2026-10-12.md) identifies
the frozen 1.0.10 artifacts. [Native lifecycle preparation](releases/MOBILE_READ_LIFECYCLE_PREPARATION_2026-10-12.md)
describes subsequent source; its inclusion must be checked per platform, not inferred
from main. Android username/avatar signup success is an owner report, not proof of
every device or network path. No mobile build is required to release admin Pages.

Employee sign-out recovery and its retained v23 inverse are recorded in
[the employee release](releases/EMPLOYEE_LOGOUT_RECOVERY_2026-10-13.md).

Gateway read recovery (live October 15, 8:46 PM MDT): request-owned origin reads replace
cross-request pending promises; public-key caching stores completed data only.
A six-second gateway budget bounds authentication, cache and origin/body waits
before existing clients' eight-second deadline. Failures identify their phase
without logging credentials or payloads. Simultaneous identical cache misses now
issue independent authorized RPCs; the existing member budget and short response
cache remain. That release used version `94343e0b-1447-495b-98c8-1db492864abe`;
rollback version `bb415821-fbe9-4d74-8716-7b36ef24a7fa` and its source are retained.
The owner approved the separate production deployment. The narrow package
preserves all baseline code outside the read/authentication blocks. Local workerd
acceptance passed for stalled public-key/header/body recovery, cache isolation and
40 simultaneous synthetic reads; 60 targeted Jest suites / 1,607 tests passed.
Existing client retries and explicit retry recover within the same QueryClient.
Downloaded production source matches the tested package; settings, secret binding
names, five Durable Object namespaces and schedules are unchanged. The bounded
release-window read found no active event, overdue outbox work or lock waits.
Existing Workers Paid capacity was checked; no plan/resource upgrade was made.
Hosted absent/invalid-token reads return 401/no-store. A real signed-in device
feed-load/post-submission acceptance check remains outstanding; local synthetic
burst checks are not a production load qualification. Private release/configuration
receipts and rollback are in `test-results/gateway-read-recovery-20261015/`.
This addresses demonstrated recovery gaps, not proof of the initial cause of the
October 15 canceled requests. No mobile binary, database, write, challenge-timing,
push or portal source was deployed with this patch. The repository includes its
read-recovery implementation and synthetic regressions.

## Admin development and release status

Required target: production-like staging for admin and the backend workflows it
controls, with isolated state and safe test destinations. The Pages release pipeline
works, but the environment is **not yet parity-complete**: safe outbound delivery,
monitoring and coordinated backend/schema
promotion remain gaps. Hosted queue reconciliation and the synthetic
schedule/intervening activation/poll activation/vote/retry/close lifecycle passed,
including single-credit behavior. These checks do not qualify the remaining
integrations. See the standing staging rule in [AGENTS](../AGENTS.md#staging-parity-standing-owner-requirement).

- Staging database: `ohrcupagdoilkwhecict`, Free `doji-staging` organization,
  Canada Central. Reconciled schema and synthetic member data; no production
  member identities, passwords or media copied. Do not reset or replay its baseline.
- Hosted staging: `admin-staging.dojipro.com`, employee Edge v8 source (v11 after
  the staging-secret refresh) and separate
  Pages project. Existing employee password/MFA works through a dedicated WorkOS
  application/audience. Gavin and Kedd have explicit staging Super Admin grants;
  other production staff do not gain staging access automatically.
- Local development: `npm run dev:admin:staging` uses the private developer
  gateway and staging employee directory without MFA. Only the owner's token has
  directory access. Its initial expiry is January 13, 2027; non-expiring revocable
  credentials are supported/tested, but no live expiry was changed. Hosted MFA
  remains mandatory. `dev:admin` is a separate offline sample-data preview.
- Local workflow routes: the staging-only registry corrections are deployed (47
  routes). Live home, assigned-work and ownership reads pass; existing routes,
  function/grant fingerprints, identity and workflow flags are unchanged. The
  existing builder includes definition-pinned upgrade/rollback and database/browser
  regression tests. Production promotion still requires hosted acceptance.
- Local resources: development Edge v9 signs
  permission-checked staging media and subscribe-only staging Ably grants. Actual
  signed-image download and seven-channel attachment passed; malformed paths,
  unauthorized objects, direct internal routes and invalid credentials were denied.
  Developer/persona checks run again before releasing signed results. Hosted MFA
  and production were not changed. The actual localhost-to-staging HTTP flow passed;
  isolated browser tests cover connection/reload/switch/revocation. Live Chrome
  acceptance passed employee selection/cancel/switch, reload restoration, realtime
  reconnection and the protected synthetic image from staging storage.
- Verification: local selection/switching, reload, writes/replay/audit and revocation
  passed against disposable PostgreSQL; live staging selection and hosted
  idea review/history/audit, report/business assignment and session restoration passed.
- Enabled staging scope: internal admin workflows with labelled synthetic records.
  The separate Worker/five objects and seven guarded Edge functions now execute
  against staging only. The poll fix is migration 291. Real one-shot alarms passed
  intervening activation, poll-card recreation, vote/identical retry, single credit
  and natural close with the 600-second window. Fixtures and audit are retained.
  Isolated Ably app `eVKl2g` relayed 26 queued synthetic events without failure;
  hosted staff tokens connect. Two-tab testing exposed session-lease HTTP 409s and
  destructive client cleanup. Staging Pages `15f9f0cf-bb6e-49a0-a504-dbc582544e41`
  coordinates requests across tabs and locks locally on unavailable authorization
  reads. Fresh login, simultaneous restoration and synthetic release/reclaim now
  pass with automatic cross-tab counts, without retry/logout. PR #26 subsequently
  merged as `c434440ba685837dc560b4e00756e9f567979c19`; all four PR/main CI jobs passed.
  Automatic staging run `40286223511` deployed that exact commit. Hosted reload,
  two-tab sessions, realtime, protected synthetic media and integrated history passed.
  Real email/push, recurring health/recovery jobs and member signup remain off.
  Business/site/mobile staging are deferred. See the [backend receipt](releases/STAGING_DATABASE_BASELINE_2026-10-14.md#staging-backend-foundation).
- Staging monitoring/email deployed October 27; monitoring connected, email test delivered.
  PR #27 merged as `fc5d4f3`; main CI `40437463837` and automatic admin staging
  deployment `40438805370` passed. Worker `02de84b9-c1be-4b18-afd5-d0f1039d7e01`
  matches its tested bundle and preserves every binding/five namespaces; rollback
  is `63b0feeb-faff-4a6c-a608-0d76867889b3`. Employee Edge v13 and the eighth
  guarded handler, `send-admin-email` v1, are active. Exact employee artifacts passed
  26 synthetic authentication/monitoring checks. Isolated Sentry project `doji-staging`
  (`4512328707342336`) accepted one synthetic event; an approved `event:read` token
  retrieved it with the staging filter. Signed-in Platform Health displayed that
  staging-only issue, fresh database observations and connected staff realtime.
  One branded, clearly labelled test email to the owner's approved mailbox was
  delivered through the guarded handler; sending was then disabled and its gate
  digest verified. Its key is domain-restricted and sending-only; ambiguous operational
  sends retain their staging receipt. Cron, production and push remain unchanged.
  Member/business/provider-owned mail and coordinated backend/schema promotion remain gaps.
  October 30 adds the separately approved hosted/local workflow-health read; see below.
- Release pipeline: PR #15 merged as `e347f4f`; all four exact-head and main
  quality jobs passed. Run `38947921226` automatically deployed Pages
  `2d75152f-260f-409e-8f1b-1e010a865b7d`. Docs-only main run `38953049163`
  correctly skipped packaging/deployment.
- Production promotion: owner-approved run `40134309699` succeeded October 24,
  promoting staging run `40117275364` at `1a9ef6b9ca36735e5986c7ad4890b27b3f8804d7`.
  Main quality run `40115658338` passed all four jobs on attempt 2; the first
  attempt's moderation-history browser flake remains unexplained (20 focused
  repetitions passed unchanged). Pages deployment `2a305892-e114-4844-8320-0f1e7aa650ea`
  retains rollback `09a9d34e-d99c-4373-a511-2ec92ea10487`. No SQL, Edge runtime,
  shared Worker, mobile, business or public-site deployment was included.
- Handoff: Kedd's individual non-expiring, revocable staging token is issued and
  stored in Bitwarden `Doji` / `admin-staging`. The actual local configuration
  loader, authorized directory/session, unauthorized-persona rejection, audit
  attribution and revoked-token rejection passed against staging. His standard-User
  vault invitation was sent after all four PR CI jobs passed; acceptance, owner
  confirmation and read-only project assignment remain pending. No provider keys,
  production access or shared password collections were granted.

Use [local development and promotion](LOCAL_DEVELOPMENT.md#admin-deployment-workflow)
for commands, [security/access](SECURITY_AND_ACCESS.md#shared-development-vault)
for handoff, and [staging acceptance/rollback](releases/STAGING_DATABASE_BASELINE_2026-10-14.md)
for exact artifacts. The [service catalog](SERVICE_CATALOG.md) owns provider purposes
and secret locations; the [system map](SYSTEM_MAP.md) owns source boundaries.

## Remaining gates

Platform-health presentation is deployed to production October 30 from verified
staging source `ef2cc4b` through owner-approved run `41125552206`. Session restoration,
staff realtime and fresh delivery/Sentry reads passed. The separately approved
backend release completed October 31: workflow observations, the employee read
bridge and scheduler-log retention are enabled in production. Backend & cleanup
now returns actual measurements. The initial bounded scan removed 156,264
successful runs older than 30 days and 15 failed runs older than 90 days; the
failure records were archived first. It completed with no remaining eligible logs
or recorded maintenance failures. Existing media eligibility/holds remain unchanged.
See the [backend release and rollback](releases/README.md#october-31-backend-monitoring-and-retention).
Deployment and rollback are in the [release receipt](releases/README.md#october-30-admin-health-promotion).
Mobile recovery remains next-build source: actionable submission/feed errors and
privacy-filtered submission context. PR #33 merged as `bf2cca9` after all four
exact-head checks passed. Mutation diagnostics add allowlisted action names and
typed comment-validation rejection reasons; this does not establish the cause of
the older `mutation.other` event or change an installed build.
The maintenance Worker/Edge and workflow observation overlay were qualified in
staging October 30, including the automatic daily wake October 31, before the
separate production release. Participation timing, member authorization and rewards
are unchanged; all 435 pre-existing public/identity function definitions and grants
were preserved. No mobile build or store submission accompanied this release.
Admin, mobile, Worker and maintenance Edge remain separate release boundaries.
See the [staging health receipt](releases/STAGING_DATABASE_BASELINE_2026-10-14.md#october-30-workflow-health-and-maintenance).

Still missing: aggregate signup/session/profile/submission/feed/media success rates,
database resource pressure and device-level notification outcomes.
The gap cards are disclosure, not implemented probes.
Staging and production record fixed-size hourly lifecycle/maintenance attempt counts,
latest cleanup receipts and failed phases. Scheduler pruning (success: 30 days;
failure: 90 days) passed synthetic hosted checks and is disabled again in staging.
Hosted checks covered
33 SQL assertions, real Storage API deletion, leased-work recovery, handler outcomes,
the Worker maintenance wake and data-retaining rollback. Existing bindings, secrets,
unrelated handlers and public function/grant fingerprints were preserved. The daily
wake passed its hosted 24-hour check October 31 at 16:54:54 UTC: one automatic
maintenance attempt completed in 2,973 ms, with scheduler pruning still disabled.
The existing guarded-media feature was not enabled by this release. The service-only
snapshot has an enabled employee read bridge and Backend & cleanup view in both
environments; local impersonation remains staging-only.
The bridge requires the existing verified employee identity/MFA and operations permission;
it adds no browser database credential. Portal runtime `workflowHealthEnabled` defaults
off; qualified deployment packages explicitly enable it. Hosted MFA and localhost
impersonation reads both passed against staging, including database and isolated Sentry. Local access
uses its own private route and revocation checks, not MFA substitution. This manual
staging acceptance package is not a CI promotion artifact. Use main's exact-head
quality checks and subsequent admin staging run for Pages source/release verification.
Legacy/orphan-file reconciliation needs its own hold-aware preparation. No universal
health/readiness claim or additional deletion/mobile release is implied.
Production dependency preflight found separate tooling blockers. The tested
security patch merged as `510a9ee`; all four PR/main quality jobs passed and
automatic staging run `41127321420` succeeded. It pins Wrangler 4.156.0 (clean audit), updates the URI decoder to
0.5.1 with a distinct-malformed-run regression, and patches supported root
dependencies without changing Expo/React Native versions. The November 5 Expo
57.0.32 alignment includes CLI 57.0.33, which removes its Zod production dependency;
the fresh root audit reports zero high/critical findings, with nine moderate and
ten low findings remaining. No forced override or downgrade was used. See the
[patch record](releases/README.md#november-5-expo-compatibility-alignment).
Production qualification and native acceptance remain separate from source patches.

| Before doing this | Required evidence/approval |
| --- | --- |
| Merge source | All four exact-head CI jobs and all 17 coverage budgets; preserve unrelated dirty work |
| Promote admin production | Verified staging artifact, current capacity/bindings, retained rollback, owner environment approval and hosted acceptance |
| Build/release mobile | Included capacity, unused version/build allocation, exact candidate tests, source-map verification and physical-device acceptance |
| Open business admission or enable mail/realtime/campaigns/billing | Separate policy/cost/isolation review and retaining rollback |
| Enable health events | Approved shared impact/capacity plan; no polling substitute |
| Add email/SMS MFA | Separate security policy; email proof is not authenticator MFA, SMS not provisioned |
| Reconstruct schema | Reconcile deployed overlays with migration history; raw migrations alone are not live-schema parity |
| Grant developer access | Named employee/vendor access, scoped revocable credential and owner-approved vault handoff |
| Claim root cause, security or capacity | Fresh correlated evidence; tests, old audits and models are not production qualification |

## Evidence and maintenance

[Release index](releases/README.md) retains artifact identities, rollback and dated
acceptance; [test handoff](TEST_SUITE_HANDOFF.md) defines current gates. Historical
notes are not commands to rerun. Retained `website/` controllers are active React
dependencies, not disposable legacy code. Keep current guidance here, service/source
ownership in their guides, and compact release evidence in the existing records.
A merge may automatically deploy admin staging; it does not release other systems
or approve production promotion.
