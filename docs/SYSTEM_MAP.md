# System and code map

Mobile connection recovery templates are maintained in
`plugins/android-read-diagnostics/stagingPoolRecovery.cts` and
`plugins/ios-session-recovery/`. Source-only release preparation uses
`plugins/nativeRecoveryPolicy.cts` for exact, non-mixed destination bindings.
The EAS-only
`scripts/install-ios-staging-recovery.cts` hook pins and prepares the iOS builder's
source dependencies; its existing filename is retained for packaging compatibility.
It performs no build, capture, upload or deployment. Android preparation binds the
same qualified recovery helper to the selected environment. Sentry's
`lib/sentryRuntimeFrames.ts` separates existing Hermes runtime offsets from app
source coordinates without changing collection or sampling. Production artifact
qualification and distribution remain separate release gates.

The redesigned moderation workspace lives in `web/apps/admin/src/review/`, with
presentation-only components in `src/workspace/` and the centralized Doji MUI theme.
`ReviewSessionView` shares the employee access gate with Dev; `review.html` is the
hosted Staging entry. `scripts/build-admin-staging.mts` packages it behind the fixed
Staging Pages proxy; `build-admin-release.mts` emits no production candidate while
the redesign remains Staging-only. `src/mock-workspace/` is an offline preview and
must not enter hosted assets. The retained connected entry remains independently
testable, not a second navigation destination in the redesigned workspace.

Employee-only bridge/recovery source is under `infra/portal-identity/employee-*`
and `supabase/overlays/employee_moderation_*`. Already installed Staging contracts
preserve original complaints, intake photo evidence, ownership and decision history.
Their exact installation/rollback evidence is indexed in `docs/releases/README.md`;
the Pages deployment must never install SQL or redeploy shared/member runtimes.

Administration access lives in `src/review/AdministrationAccess.tsx`, the
`portal-data/employee-access` contract and `employee_access_v1` private SQL overlay.
`EmployeeGroups`, `EmployeeGroupEditor` and `EmployeeTransferList` provide cards
and full-page membership editing. `useAccessEmployees` uses the bounded private
`employee_access_directory_v2` read; `useAccessSave` preserves explicit identical retries
for direct group and access saves. The additive `employee_access_direct_save_v1`
overlay removes only the private command's minimum reason length; installation is
separately gated and retains audit records and member-contract isolation.
The independent employee runtime dispatches atomic replacement and membership
commands; `employee-private-access.ts` adds scoped hints to the existing socket.
Groups have no provider/mail integration or permission inheritance. Staging
qualification and rollout remain separate from any hosted frontend deployment.

HR's `src/review/HrWorkspace`, `HrRecordPage` and `HrTablePage` share
`portal-data/employee-hr` and the private `employee_hr_v1` overlay. The independent
employee adapter admits fixed HR routes only behind `employeeHrEnabled`.
Preparation records and reporting lines never provision identities or grant roles.
Session-only drafts and identical retries use `hrDrafts` / `hrState`; directory
hints reconcile the existing `team` query area. Hosted exposure is separately gated.

Employee experience uses `DevelopmentPeople`, `EmployeeWorkInformation` and
`portal-data/employee-directory`, not the privileged HR or Access directory reads.
`employee_people_v1` projects seven professional fields, exact employee/self
reads and 20-row keyset pages behind `employeeDirectoryEnabled`. Employee-safe
`staff:access:people` hints reuse the existing socket and `team` reconciliation.
The Staging qualifier/employee package builder accept an explicit `directory`
surface; existing HR qualification and rollback remain separate.

Mobile action feedback uses shared `components/ui/Button.tsx`,
`InlineFeedback` and `PausedReadFeedback`. `lib/actionFeedback.ts` supplies safe
action-specific errors; `hooks/useActionIntent.ts` owns account-fenced, memory-only
explicit retry for submissions and comment edits. Existing comment/profile recovery
keeps its specialized contracts. These changes add no backend or moderation policy.

This maps Doji's surfaces to code and services. Versions describe the audited
**source lockfile**, not every installed store binary. See
[Current state and gaps](CURRENT_STATE_AND_GAPS.md) for deployment qualifications.

`DojiContributorHero` and `CountdownRing` own the participation spotlight design.
`useDojiContributor` / `lib/dojiContributor.ts` use the additive authorized
`member_doji_contributor_v1` read and indexed editorial link, with no member access
to editorial tables. The offline database fixture verifies privacy, all Doji types
and rollback; the additive read/index also passed hosted Staging qualification.
The read/index is now qualified in production; native artifact/store distribution
remains a separate boundary. See current state for the exact release receipt.

Social phone alerts use `supabase/overlays/social_phone_alerts_v1*`, the
existing `relay-domain-events` runtime and `_shared/social-phone-alerts.ts`.
`useSocialPhoneAlertCapabilities` gates the additional settings; existing Activity
Center reads and foreground/reconnect reconciliation remain authoritative. This
source ownership does not imply hosted activation. The November 17 production
receipt records the enabled, notification-only relay package; unrelated email and
business changes in main's full closure are excluded from that deployment.
`late_friend_trailing_alerts_v1*` prepares the additive late-friend queue correction
and retaining inverse. The existing relay handles deferred leases; native/Activity
Center attention helpers supply bounded snapshot watermarks. No new job is added.
`comment_trailing_alerts_v1*` extends the same bounded queue/deferral policy to
comments, with a separate exact-definition guard and retaining rollback. The
social-phone harness covers both categories, including concurrent follow-ups.
`notification_group_dismissals_v1*` owns source-filtered history reads and additive
snapshot dismissal commands; `notificationGrouping`, `notificationVisibility`,
`notificationHistoryQueue` and `useNotificationCenter` own optimistic visibility,
account-fenced receipts and authorized reconciliation. Both overlays share the
offline social-phone database harness; hosted production qualification and native
distribution are recorded separately in current state.
`_shared/staging-push-egress.ts` owns the separately gated Staging-only relay
provider/device allowlist; `build-staging-edge.mts` installs it without changing
the shared handler. `lib/notificationSetupFeedback.ts` separates binary availability
from OS permission denial in Notification Settings.
`useNotificationPresentation` owns the mounted native-inbox dismissal barrier;
`useNativeNotifications` waits for it before authenticated response navigation.
Android uses the hidden commit and iOS the native dismissal acknowledgement.

The current mobile distribution is 1.0.18 / iOS 111 (public App Store) and Android
38 (existing closed Alpha), built from `298f18d`. Production `mobile_release_policy` and
`get_mobile_release_policy` own the minimum/latest versions;
`hooks/useAppUpdatePolicy.ts`, `lib/appUpdate.ts` and `AppUpdatePrompt` own the
cached read, version decision and required store-link dialog. Store approval,
policy configuration and native installation are distinct states. See the
[release closeout](releases/MOBILE_RECOVERY_RELEASE_1_0_18_CLOSEOUT.md).

## Product surfaces

`lib/accountMonitoring.ts`, `sessionRefreshMonitoring.ts` and the existing
`mobileDiagnosticContext` own opt-in Staging account/session/profile observations.
`account_monitoring_v1` extends the existing bounded diagnostic history;
`infra/portal-identity/account-history-read.mts` projects it through the authorized
health read. `AccountHistory.tsx` uses existing health reconciliation, not another
timer. `PlatformDeviceProblems` projects those account/profile and submission
histories into bounded overview cards; exact-attempt navigation expands the existing
Device reports evidence. Device reports remain separate from service-health totals.
See the [Staging qualification](releases/ACCOUNT_MONITORING_STAGING_2026-12-18.md)
for installation, Dev/hosted acceptance and remaining coverage limits.

`plugins/withIOSCameraComparison.cts` and `plugins/ios-camera-comparison/` own the
opt-in Staging iOS picker A/B patch and bounded, default-off local markers.
`app.config.ts` validates the isolated profiles; `app/_layout.tsx` suppresses Sentry
initialization only for explicit comparison artifacts. Ordinary native behavior is
unchanged. See the [comparison gates](releases/IOS_CAMERA_COMPARISON_2026-12-07.md).

| Surface | Address or entry | Source and packaging | Identity |
| --- | --- | --- | --- |
| Member app | iOS/Android Doji; `doit` deep links | `app/`, `components/`, `hooks/`, `lib/`; Expo/EAS | Supabase Auth; no WorkOS member migration |
| Public website | `https://dojipro.com/` | `web/apps/site` Next static export; legal sources retained in `website`; `doji-site` Pages | Public information |
| Safety and Removal Center | `https://dojipro.com/safety-removal/` | `website/safety-removal/`, dedicated Edge handlers | No account/attachments; Turnstile and private status code |
| Employee admin | `https://admin.dojipro.com/` | `web/apps/admin`, retained browser adapters and exact proxy packaging; `doji-admin` Pages | Independent WorkOS + MFA, opaque cookie and Postgres staff permissions |
| Employee staging | `https://admin-staging.dojipro.com/` | Same admin source; separate `doji-admin-staging` Pages and staging Edge | Shared employee WorkOS identity, separate application/access grants, SQL login and session keys; synthetic member data only |
| Business application portal | `https://business.dojipro.com/` | `web/apps/business`, retained application controller, owned auth/setup; `doji-business` Pages | Independent WorkOS business realm, approval/setup/MFA workspace gate |
| Business marketing | Public `/business/` source | `website/business/index.html` | Marketing source does not prove campaign capability |
| Business workspace prototype | Local `/business-portal/` | `website/business-portal/index.html`, prototype branch in `portal.mts` | Sample/browser-local state, not production billing or campaign backend |
| Legacy mobile admin routes | `app/(app)/admin/` | Existing React Native screens/hooks | Legacy surface; a member token cannot become a WorkOS employee credential |

Public routes also include `/privacy/`, `/terms/`, `/community-guidelines/`,
`/child-safety/`, `/support/`, `/delete-account/` and `/delete-data/`. Business
terms/privacy are built separately with versioned URLs by
`website/build-business-legal.mts`. Do not alter approved legal promises as UI cleanup.

## Technology stack

[Sparks economy](SPARKS_ECONOMY.md) maps the default-off v2 reward bindings,
private receipt/cap ownership and offline balance/concurrency qualification.
`supabase/overlays/member_first_doji_v1*` owns the authorized first-responder read
and completion-order index; `first_doji_badges_v1*` adds the private canonical
winner/count ledger and prospective lifetime tiers. Their standalone database
harnesses and `sparks-economy.mts` also run in the main database suite. The backend
source remains independently released from the mobile celebration UI.
`FirstDojiCard`, `useFirstDoji`, `firstDojiCache` and `firstDoji` own the gated
card/read/privacy reconciliation under matching release bindings. `useFirstDojiWins` and `FirstPlaceIcon`
provide catalogue-aware lifetime progress and the shared medal. The
`useCommentSubmission`, `submittedCommentRows`, `useSubmittedCommentRows` and
`useCommentPostScroll` helpers own actor feedback, retry recovery and root reveal
without replacing the server's comment cursors or inline reply structure.

`lib/feedMediaWindow.ts` owns bounded feed image lookahead, separate from visible
post-channel subscriptions. `lib/reactionReadConsistency.ts` coordinates local
reaction writes with feed, detail and engagement reads; server authorization and
audience-specific aggregates remain owned by the existing RPC contracts.
`lib/postDetailEngagement.ts` hydrates authorized post detail from the existing
Everyone engagement snapshot, not legacy stored counters or loaded comment pages.
`lib/heartConsistency.ts` and `hooks/useHeartMutation.ts` provide shared ordering
for comment/poll-answer hearts. `lib/memberProfileQueries.ts` owns viewer-keyed
profile/relationship options shared by navigation warming and route observers;
`ProfileFriendButton` and `useProfileActionReadiness` prevent guessed actions.
`useReadAvailability`, `useManualRefresh`, and the shared `ReadConnectionNotice`,
`ReadLoading`, `ReadFailureFeedback` and `SkeletonSwap` components separate paused
reads from active loading across member routes, retaining authorized cache and
bounding refresh gestures without cancelling shared reads or replaying writes.
`LockedPostBody` selects text-only locked previews from safe challenge metadata;
it does not load protected answers or media.
`commentThread` preserves cursor-compatible root order and chronological replies;
`useCommentPageLookahead` bounds comment prefetch to one page beyond the viewport.
`lib/retainedCommentRoots.ts` bounds visible-ID refresh for accumulated root pages;
the inline list retains loaded roots and only pages downward, while replies stay bounded.
`lib/commentWindow.ts` owns the separate bounded, bidirectional root/reply
window model; `useCommentWindow`, `commentWindowReads` and `commentPageReads` own
account/lifecycle fencing, reconciliation and validated transport. The release-gated
`InlineCommentList` flattens roots and expanded replies into one virtualized list;
`InlineReplyWindow` owns headless per-parent observers and `useInlineWindowPaging`
owns viewport-adjacent reads. `inlineCommentPaging` composes loaded roots and
bounded per-parent reply windows. `PostCommentsThread` retains the shared rows/composer and fallback reader.
`commentWindowCache` owns per-record write reconciliation;
the cache family participates in targeted realtime and native lifecycle recovery.
The additive
`supabase/overlays/member_comment_pages_v2*` reads/index and retaining inverse are
tested by `scripts/database/member-comment-pages.mts` in an owned offline database.
`member_comment_reply_counts_v1` separately upgrades the private projection with
audience-safe exact reply totals; it has an exact retaining projection rollback.
Neither their presence nor the synthetic 100K fixture proves hosted/native readiness.
`FriendRequestActions` shares row-owned response controls between requests and
notifications. The response hook applies confirmed record updates, not list rollback.
`member_profile_search_v1` owns public-name/username search and its GIN index;
`scripts/database/member-profile-search.mts` verifies isolation, query plan and
retaining rollback in an owned disposable database. Hosted installation is gated.
The superseded comment-only optimism helper was consolidated into the shared
heart module; its regression cases remain, and the prior file is recoverable in Git.

Mobile variants are resolved by `app.config.ts` and
`plugins/mobileEnvironment.cts`; `app.json` remains the production base.
Development/staging use separate app identities, schemes, staging service bindings
and the generated STG icon. `lib/mobileStaging.ts` gates staging token registration
and separates APNs signing from the data environment. `scripts/mobile-candidate-ci.mts`
is a read-only source preflight, not a build dispatcher. Hosted/mobile activation
is still gated; see [mobile staging ownership and acceptance](MOBILE_STAGING.md).
`scripts/mobile-dev.mts` owns local Metro startup from the editing checkout,
external public-client configuration validation and explicit trusted-LAN mode for
Android/iPhone Dev clients. It never builds, submits or activates delivery gates.
`plugins/android-read-diagnostics/fetchBodyRepair.cts` owns the hash-guarded Expo
57 Android body-error backport, applied during native prebuild.
`DojiReadConnectionRecovery.java` in the same plugin owns the Expo-only,
read-scoped HTTP/2 cancel/idle-pool recovery policy. The local-only
`scripts/android-transport-probe` qualifies both in release mode with credential-free
HTTP/1.1 and TLS HTTP/2 loopback faults; it is not a deployable member artifact.
The `supabase/overlays/staging_mobile_signup_v1.sql` adds default-off,
staging-only test-alias admission before the existing minimum-age hook. Its owned
database fixture is `scripts/database/staging-mobile-signup.mts`; it does not
configure SMTP, redirects or hosted signup and never creates fixture accounts.
Its historical staging deployment is retained, but the alias wrapper is no longer
bound. Before User Created calls the original minimum-age hook directly; staging
accepts ordinary test emails and auto-confirms them, matching production signup.
SMTP and exact Dev/Staging redirects are separate configuration. The owner confirmed
iPhone Staging signup; recovery mail and complete workflows remain unqualified.

| Layer | Audited source version or family | Role |
| --- | --- | --- |
| Expo | 57.0.34 | Native toolchain and modules; source patch, not a new store binary |
| React Native / React | 0.86.3 / 19.2.3 | Native rendering and UI |
| Expo Router | 57.0.32 | Route groups, protected stack, five main tabs and deep links |
| TypeScript | Root 6.0.3; Worker package separate | Strict app, portal, tooling, fixture and contract checks |
| TanStack Query | 5.100.9 | Server cache, paging, invalidation, bounded recovery |
| Zustand | Root lockfile | Limited auth/navigation/challenge/celebration state, not database truth |
| Supabase JS | 2.105.3 | Member Auth, PostgREST/RPC and Storage |
| Ably | 2.26.0 | Authorized event channels and recovery |
| Native interaction | Expo Camera/Image Picker/Image/Video/Notifications, Reanimated, Gesture Handler, Keyboard Controller | Capture, display, gestures, native alerts and keyboard-safe forms |
| Forms/validation | React Hook Form, Zod, portal validators | User feedback; server checks remain authoritative |
| Uploads | TUS and server reservations | Resumable private media objects |
| Database | Supabase Postgres, RLS/RPCs, Vault, `pg_net` | State, authorization, receipts and outbox |
| Edge | Supabase Deno TypeScript functions | Privileged integrations with handler-owned authorization |
| Orchestrator | Cloudflare Worker and Durable Objects | Alarms, relay, fanout, maintenance, health and member gateways |
| React web | React 19.3.0, MUI 9.4.0, Vite 8.3.4, Next 16.4.5, TanStack Query 5.104.1 | Vite admin/business SPAs, Next static public site, shared MUI/Emotion theme |
| Retained browser contracts | HTML/CSS/TypeScript, esbuild registry | Auth/application/safety adapters, legal content and exact proxy/artifact packaging still used by React |
| Independent identity runtime | `jose` 6.2.8, `pg` 8.16.3, WorkOS APIs | Verified external identities and restricted durable sessions |
| Quality | Jest, React Native Testing Library, Playwright/axe, ESLint, Prettier, Supabase tests | Unit, contract, accessibility, browser and database checks |

Sources: [root package](../package.json), [lockfile](../package-lock.json),
[Worker package](../infra/doji-orchestrator/package.json),
[identity package](../infra/portal-identity/package.json).
Web versions are separately locked in [web workspace](../web/package.json) and
its app/package manifests. Do not collapse web React 19.3 into mobile React 19.2.
Do not upgrade packages merely to match a tutorial.

Health assessment lives in `website/admin-portal/health-model.mts`. Redesigned
Platform Health uses `review/DevelopmentHealth.tsx` and its `PlatformHealth*`
views for attention, service checks and coverage, reusing connected Operations
evidence tables and the existing session-scoped health reads/summary refresh.
`operational-health/server-health.ts` and `_shared/server-health-contract.ts` own
the Staging-only fixed Supabase log aggregate. `server_health_v1` stores the bounded
private projection and enriches the existing cache. Portal `server-health.ts` and
`PlatformServerHealth` validate/render it; the overview links to Backend & cleanup.
`qualify-server-health-staging.mts` rehearses permissions, unchanged contracts and
retaining rollback. `configure-server-health-staging.mts` maintains only the new
Staging gate/token without exposing secret values. These are separate backend
changes, not implicitly deployed with the frontend.
`operational-health/gateway-health.ts` and `_shared/gateway-health-contract.ts`
own the two fixed Worker aggregate reads. `gateway_health_v1` stores one private
observation and three latest lane states, enriching the same cache; portal
`gateway-health.ts` and `PlatformGatewayHealth` validate/render them. The matching
`qualify-gateway-health-staging.mts` and `configure-gateway-health-staging.mts`
support its separately gated rollout. Slow/failed operation investigation is owned
by `operational-health/request-investigation.ts`, `_shared/request-investigation-contract.ts`
and `request_investigation_v1`. Portal projection and MUI presentation are
`portal-data/src/request-investigation.ts` and `review/RequestInvestigation.tsx`;
the matching qualification/configuration scripts isolate its installation and gate.
`platform_progress_v1` enriches the existing snapshot insert with private bounded
readiness/cleanup probes; Staging alone is enabled. `platform-progress.ts` projects
the result and `PlatformHealthProgress` displays it without a new refresh loop.
The owned database harness is `scripts/test-platform-progress-database.mts`;
`qualify-platform-health-staging.mts` gates exact-source qualification and retaining
rollback. This does not deploy with the frontend or change member commands.
`platform_incidents_v1` adds private observation-side history and bounded cleanup
wait explanations to that same cache. `platform-incidents.ts` validates its projection;
`CleanupExplanations` and `PlatformHealthIncidents` own deferred presentation.
`qualify-platform-incidents-staging.mts` pins the Staging project and tested source,
checks existing contracts, and qualifies a retaining rollback before enablement.
`platform_cleanup_holds_v1` corrects only the two private monitoring reads to
recognize existing report-evidence holds. Its paired inverse restores exact saved
definitions; `qualify-cleanup-holds-staging.mts` pins Staging and rehearses the
synthetic regression and rollback before installation. Cleanup commands are unchanged.
`platform_completion_health_v1` adds an independent bounded completion/Sparks
consistency read to the snapshot. `completion-health.ts` validates aggregates;
`PlatformCompletionHealth` owns the deferred MUI view and `completion-health-checks`
feeds overview/coverage. `test-completion-health-database.mts` owns isolated
regression; `qualify-completion-health-staging.mts` pins the tested source, project
and retaining rollback. No member, reward or frontend polling contract changes.
`platform_completion_investigation_v1*` extends that scan with fixed-field record
evidence and private retained incidents. `completion-investigation.ts` validates
the payload; `CompletionInvestigation` and `CompletionRecordEvidence` render the
deferred read-only details. Its guarded Staging qualifier pins source and existing
contracts; the same database runner covers both monitoring generations.
`lib/submissionJourney.ts` links mobile submission
steps in the existing diagnostic timeline; it is not an aggregate analytics service.
It also owns typed post/poll content validation and pre-upload phase attribution.
`memberReadDiagnostics` retains request-scoped lifecycle evidence for both retry
attempts; `reconcileQueries` cancels badge catalogues on suspension while preserving
their successful Infinity caches. These mobile source changes require native qualification.
`lib/submissionOutcomeCounts.ts` prepares bounded, memory-only submission and read
observations. Default-off `MobileWorkflowReporting.tsx`/`mobileWorkflowReporter.ts`
detach foreground batches; `contracts/mobileWorkflowTelemetry.ts` owns their fixed
shared schema. The scoped contracts package declares ESM for strict Node/Edge and
native tooling without adding dependencies. `mobile-workflow-report` verifies the
member bearer; `mobile_workflow_counts_v1` owns private bounded device counts and
admission, not authoritative completion/reward evidence. `mobile-workflow-read.mts`
projects only fixed counts; the employee/development `mobile_workflows_v1` overlays
and `employee-mobile-workflows.mts` enforce read authority. `OperationsMobile.tsx`
shows device reports through existing health detail, not a new timer. The
Staging-only acknowledged path uses `submissionReportQueue.ts`,
`submissionReportSender.ts`, `submissionReportStorage.ts` and
`contracts/submissionReporting.ts`. The bounded Staging outbox uses existing
AsyncStorage and the already-locked pure-JavaScript hash library for local
account fencing, with no native dependency or service addition. The
`submission_reporting_v2` overlay owns bounded private receipts/history;
`submission-history-read.mts` projects authorized failure/recovery evidence and
`SubmissionHistory.tsx` renders it through the existing health reconciliation.
It does not alter member submission commands or prove server completion. See
[qualification and remaining limits](releases/SUBMISSION_REPORTING_STAGING_2026-12-18.md).
The mobile
reporter's standalone staging packager excludes other backend handlers. `apiQueryCache.ts` counts fixed read
families with account fences. The `monitor_incident_history_v1` overlay,
Worker `monitor-history.ts` and operational-health's same-named Edge adapter own
ordered incident evidence. `employee_monitor_history_v1` and the employee runtime
bridge own the restricted recent-history read. `admin_development_monitor_history_v1`
adds its staging-persona equivalent. `OperationsIncidents.tsx` and portal-data's
`monitor-history.ts` render/project bounded history in the existing health read;
evidence/coverage views share the deferred backend bundle. The separately approved
Worker/SQL/Edge reporting and employee/development read paths are enabled in staging;
Staging mobile ingestion is enabled for separately approved device qualification.
`scripts/mobile-dev.mts --report-workflows` explicitly opts a Dev session into
Staging counts; ordinary Dev and binary profiles remain off. The deployed endpoint
matches reviewed main; earlier real-Auth qualification covered both platforms,
all 60 categories, replay/rate/authorization fences and the server projection.
`scripts/qualify-device-reporting-staging.mts` verifies the exact Staging binding,
unchanged contracts/permissions and retaining gate rollback. Native builds and
the hosted enabled-count display still require separate qualification. See
[device acceptance](releases/DEVICE_REPORTING_STAGING_2026-12-17.md).
The staging UI uploaded, but its workflow's
post-deployment verification failed; the newer `8249743` staging run passed exact
artifact/receipt and hosted acceptance. The original failure cause remains unknown.
`scripts/admin-release-verification.mts` owns the exact post-upload readback checks
and safe step checkpoints; `deploy-admin-release.mts` retains upload/receipt ownership.
See the [staging receipt](releases/README.md#november-4-staging-evidence-reads-and-monitor).
`scripts/database/monitor-history.mts` and `test-employee-health-database.mts` test
those contracts offline. `scripts/monitor-check.mts` is a one-shot external probe,
not itself a configured runner or alert sender. Sentry monitor `10858429` supplies
the staging independent check. Sentry confirmed queued failure emails were filtered
after recovery, before provider handoff; the owner accepted this behavior and closed
the investigation without more drills or threshold changes. Retained history records
the second drill's failure and recovery. All new gates default off; production
read/reporting gates are unchanged.
`operational-health/sentry-monitor-history.ts` owns the staging-enabled, separately gated import
of real Sentry checks into the existing watchdog observation RPC. Its shared
`sentry-monitor-contract.ts` owns the fixed staging destination and strict projection;
staging egress grants only its exact configuration/check GETs to the qualified collector package.
Maintenance continuation is owned by `DataMaintenanceAlarm`,
`supabase/functions/run-data-maintenance` and `_shared/maintenance-progress.ts`.
Backend observations are in `_shared/workflow-health.ts`; bounded private
counts, cleanup receipts and scheduler-log holds/retention are defined in
`supabase/overlays/workflow_health_v1.sql`. Its paired rollback disables without
dropping evidence. `scripts/database/workflow-health.mts` runs the owned offline
database checks and is also part of the main database harness.
`supabase/overlays/doji_readiness_v1.sql` defines a default-off,
service-only exact-occurrence probe, enabled in Staging through the separately
qualified `platform_progress_v1` cache integration. `scripts/database/doji-readiness.mts` tests
poll/card/window observations, permissions and rollback without changing member
contracts. Latest/next selection and portal presentation are owned by the
Platform Health integration above, not by member lifecycle commands.
The `employee_workflow_health_v1` SQL bridge and portal `employee-health.mts`
serve the default-off authorized read; `OperationsWorkflows.tsx` and portal-data's
`workflow-health.ts` own the deferred UI and bounded projection. Local staging
uses `admin-development-health.mts` and the private `admin_development_health_v1`
route with developer/persona reauthorization, not hosted MFA substitution.
Current state distinguishes these prepared changes from deployed services.
`employee-sentry.mts` owns the bounded provider read and safe failure diagnostics;
`employee-health.mts` retains authorization, cache and source-revision ownership.
The `employee_health_snapshot_v1` overlay and operational-health's
`employee-health-snapshot.ts` sidecar own the bounded delivery/workflow cache.
The default-off `employee-health-summary.mts` adapter serves the fixed authorized
summary through employee HTTP and the staging-only development route.
`HealthSummaryStatus.tsx` owns its session-scoped portal-wide display and visible/
online refresh, reconciling mounted Operations queries only. In cached mode,
`employee-health.mts` reads stored delivery/workflow data and the existing bounded
Sentry cache; it never falls back to aggregate scans. The retained snapshot is
not incident history or complete platform coverage. Collection and hosted cache
reads are enabled in staging and production; development reads remain staging-only.
Health broadcasts are disabled. See current state for hosted acceptance.

## How requests connect

Development has a separate Supabase database, `ohrcupagdoilkwhecict`, in the Free
`doji-staging` organization. It contains the qualified schema and synthetic data,
not production member identities, credentials or media. Approved employee subjects
are explicitly mapped to separate staging roles. The staging employee runtime and
Pages package are deployed separately; owner password/MFA login is verified.
The staging backend uses `infra/doji-orchestrator/wrangler.staging.jsonc` and
`src/staging.ts`: the same Worker implementations with exact staging bindings and
five independent Durable Object namespaces. Execution and the one-minute health
observation cron are enabled in staging; this is not a challenge scheduler.
`scripts/build-staging-edge.mts` packages eight lifecycle/health/realtime/email
handlers behind `_shared/staging-egress.ts`, restricting fetches to staging,
its scoped Ably credential and explicitly gated test-email destinations.
Timed lifecycle and single-credit voting passed.
Ably app `eVKl2g` isolates staging channels under the existing account; relay and
hosted staff connection and cross-tab queue reconciliation passed. Sentry uses the
separate `doji-staging` project. One branded admin test email was delivered through
Resend; ongoing sending, real push and business/mobile staging remain disabled.
See [staging connection requirements](LOCAL_DEVELOPMENT.md#hosted-staging-database).
The current scope is admin only; business/site/mobile staging are deferred.
`scripts/build-admin-staging.mts` builds the admin Pages artifact from source with
`employee-staging-pages-worker.mts` as its fixed-environment proxy entry. It does
not deploy. `web/apps/admin/vite.staging.config.ts` and `dev/` supply the separate
loopback-only connected frontend command; only fixed employee routes reach the
staging Pages host. Hosted cookies stay in per-browser server memory; no developer
WorkOS/SQL/API keys are needed. Local and hosted staging share the yellow
`StagingEnvironment` strip; hosted staging never includes developer impersonation.
Internal workflow reads and hosted staff realtime are enabled independently.
Local impersonation uses the same resource policy with a distinct developer context:
staging-only media signing and subscribe-only Ably grants, never fabricated MFA.
The separate `buildAdminDevelopmentEdge` packager in `build-staging-edge.mts`
bundles its infra dependencies; the eight-handler backend package excludes it.

The separate staging-only development-auth path lives in
`supabase/overlays/admin_development_v1.sql` with its retaining rollback;
`scripts/build-admin-development-sql.mts` pins reviewed existing assurance gates
and the command manifest. Deployed `admin_development_employees_v2.sql` provides an
employee-directory selector with separate developer grants. The paired
`employee_shared_staging_v1.sql` pins the shared issuer/staging audience; each has
a retaining inverse. `infra/portal-identity/admin-development.mts` and
`supabase/functions/admin-development` implement its restricted server gateway.
`vite.development.config.ts` and `web/apps/admin/dev/development-*` own the local
credential loader, relay, transport and persona selector. The gateway/SQL are
enabled only in staging, with Gavin/Kedd employee mappings and a private owner credential.
The local mode is verified against disposable PostgreSQL and the live staging
HTTP/SQL path. It does not alter the normal employee WorkOS
bridge or mint member/Auth tokens; neither development entry enters hosted bundles.

```text
Member UI -> hook -> member JWT command gateway -> atomic Postgres RPC
                                                   | state + receipt + outbox
                                                   v
             durable relay -> Ably identifier hints -> authorized cached reads
                           -> eligible APNs/FCM alerts

Employee UI -> same-origin Pages proxy -> employee-portal-v2 Edge
              opaque host cookie          WorkOS password/MFA verification
                                          restricted session/application SQL roles
                                          existing atomic staff contracts

Safety form -> Turnstile + dedicated Edge -> private case/history/alert queue
                                         -> scoped review and exact-target moderation
                                            only after staff confirmation
```

Shared data does not mean shared credentials. The member gateway forwards the
member JWT/RLS context; it has no Supabase service-role key. The employee Pages
proxy has a dedicated proxy key, not the database/password/signing credentials.
Resource authorization and privileged signing remain server-side in the Edge runtime.

## Challenge lifecycle

`schedule-daily-challenge` prepares an occurrence and registers its exact alarm.
The durable event alarm owns prelive, activation and close. Prelive removes the
previous occurrence from the active feed without erasing historical completion/XP.
Activation commits live state and delivery work; close chains the next event.

The standard window is ten minutes by Postgres time. Existing signup-day and paid
buy-in exceptions are server-owned contracts, not permission to extend a phone
timer. Completion returns directly to feed. See
[realtime guarantees](REALTIME_ARCHITECTURE.md#guarantees).
`participation_deadline_v1.sql` owns the narrow expiry-trigger correction and
retaining inverse; `scripts/database/participation-deadline.mts` reproduces the
pre-live grace loss and verifies recovery/close isolation offline. The correction
is deployed and transactionally qualified in staging only; production remains gated.
`ChallengeTimer`/`CountdownRing` own deadline text; only ring progress is capped.

There is no recurring due-challenge poller. There **are** separate scheduled health
and safety/media recovery checks; those must never become the challenge clock.

## Data ownership and code entry points

| Area | Ownership | Start reading |
| --- | --- | --- |
| Member identity/profile | Supabase Auth/Postgres | `lib/supabase.ts`, `stores/useAuthStore.ts`, `lib/initialSessionBootstrap.ts` |
| Optional profile disk baseline | Bounded native wait before authoritative reconciliation | `lib/profileFetchPolicy.ts` |
| Challenge timing | Database occurrence/eligibility | `hooks/useUserEvent.ts`, `lib/serverClock.ts`, `lib/participationGate.ts` |
| Feed/social/profile reads | Authorized bounded snapshots | `lib/feedQueries.ts`, `lib/profileQueries.ts`, `hooks/useComments.ts`, `hooks/useFriendsPaged.ts` |
| Public profile projection | Explicit safe fields, never `profiles(*)` | `lib/profileFields.ts`, `lib/publicProfileView.ts` |
| Writes/replay | Atomic RPC and stable receipt | `contracts/authenticatedCommands.ts`, `lib/commandGateway.ts`, `lib/dojiWriteReceipt.ts` |
| Profile-setting recovery | Account-lifetime immutable save and explicit retry | `lib/profileUpdate.ts`, `components/profile/ProfileSaveRecovery.tsx` |
| Cache | TanStack Query; account-scoped persistence | `lib/queryClient.ts`, `lib/queryPersistence.ts`, `components/QueryCachePersistence.tsx` |
| Dormant social cache retention | Whole-query eviction; mounted/read/write protection | `lib/inactiveQueryBudget.ts` |
| Events and lifecycle | Targeted hints then authorized reconciliation | `hooks/useDomainRealtime.ts`, `lib/domainRealtimeHandler.ts`, `lib/reconcileQueries.ts`, `components/QueryLifecycle.tsx` |
| Media | Reserved private objects, bounded signing | `lib/postMedia.ts`, `lib/postMediaSigning.ts`, `hooks/usePostMedia.ts`, `_shared/moderation-media-storage.ts` |
| New feed-media readiness | Per-feed bounded queue and stale-result fencing | `hooks/usePreparedFeedPosts.ts`, `lib/feedPreparationQueue.ts`, `lib/feedPostPreparation.ts` |
| Resumable upload lifetime | Bounded preparation and forward-progress watchdog; retained resume identity | `utils/resumableUpload.ts`, `lib/resumableUploadLifetime.ts` |
| Native image preparation | Two native operations, bounded waiting queue and arrival deadline | `lib/imagePreparation.ts`, `utils/upload.ts` |
| Activity history | Durable account state | `contexts/NotificationCenterContext.tsx`, `lib/notificationHistoryQueue.ts` |
| Phone alerts | Outbox policy and installation claims | `lib/pushNotifications.ts`, `hooks/useNativeNotifications.ts`, `_shared/notification-policy.ts` |
| Sparks/shop/badges | Server ledger and atomic uniqueness | `hooks/useSparks.ts`, `hooks/useShop.ts`, `constants/sparks.ts`, corresponding SQL |
| Drafts/sheets/selection | Local component state | Shared UI and portal form/drawer modules |

`_shared` above means `supabase/functions/_shared/`. Main relational families are
`profiles`, `challenges`, `daily_events`, `user_events`, `posts`, `poll_votes`,
`comments`, `reactions`, `friendships`, shop ownership, badges, notification state,
moderation/audits and `domain_event_outbox`. Private portal/business/safety schemas
are not general member APIs. `types/database.ts` helps find member contracts;
inspect SQL and grants to establish authorization, not types alone.

## Realtime and delivery

`doji:global` announces phases; `user:{id}:events` is member-private. Feed,
leaderboard and mounted-post subscriptions are bounded/focus-aware.
`moderation:global` is staff-only. Global profile broadcast is retired; business
private realtime preparation exists but is not enabled in the recorded launch.

Poll totals are global; social activity is friend-scoped. Phone alerts follow the
allowlist and preferences, with durable deduplication. Ambient activity may remain
in-app. Provider acceptance is not a phone-display receipt. In scale mode, a failing
gateway must not silently stampede the database via a direct fallback.

## Repository map

| Path | Responsibility |
| --- | --- |
| `app/` | Expo Router screens, route groups and navigation |
| `components/` | Shared and feature UI |
| `hooks/`, `lib/`, `contracts/` | Reads, atomic commands, rules, gateways and reconciliation |
| `contexts/`, `stores/`, `constants/`, `types/`, `utils/` | Providers, small client stores, tokens, types and helpers |
| `assets/`, `store-assets/` | Branding and store assets |
| `supabase/migrations/`, `supabase/tests/` | SQL history and DB contract tests |
| `supabase/functions/` | Integration entrypoints and shared server helpers |
| `infra/doji-orchestrator/` | Shared production Worker and its package/lockfile |
| `infra/portal-identity/` | Independent employee and business identity/session runtimes |
| `web/apps/{admin,business,site}/` | Primary React UI: Vite admin/business, Next static public site |
| `web/packages/{ui,portal-data}/` | Shared MUI branding/components and authorized session-scoped data adapters |
| `web/tests/` | Vitest/Playwright fixtures, connected and exact-package artifact regressions |
| `website/` | Retained browser controllers, legal/safety sources and release packagers; active dependencies |
| `__tests__/`, `lib/__tests__/`, `website/*/e2e/` | App/contract/browser regressions |
| `scripts/` | Mixed local tools and historical production operations; inspect before executing |
| `docs/`, `docs/releases/` | Current handbook and separately indexed release/rollback evidence |
| `supabase/overlays/` | Individually reviewed SQL changes and inverses, not ordered migrations |
| `.github/workflows/quality.yml` | Quality workflow, not automatic deployment |
| `.github/workflows/admin-staging.yml`, `admin-production.yml` | Admin-only Pages pipeline; automatic staging and owner-approved production promotion verified; exact release receipts are in current-state guidance |
| `scripts/{admin-release-*,build-admin-release,deploy-admin-release}.mts` | Admin dependency selection, immutable packages, target/receipt verification; no shared backend deployment |
| `test-results/`, generated website output | Local artifacts/evidence; not automatically available or safe to share |
| `.artifacts/`, `credentials/`, `.env.local` | Sensitive/local material, not a developer handoff bundle |
| `android/`, `ios/`, `.expo/`, `node_modules/` | Generated/dependency state, not source authority |

## Design system

Mobile uses `constants/theme.ts`, `ThemeContext`, `components/ui` and shared
avatar/frame components. Reuse `AppDialog`, `AppSheetModal`, keyboard-aware fields
and `ReadFailureFeedback`; preserve light/dark, accessibility and Reduce Motion.

React portals share `web/packages/ui` (MUI/Emotion Doji theme and standard controls).
Full-page records replace drawers; MUI dialogs handle consequential confirmations.
Home uses greeting/next Doji/attention cards; Team uses a directory and role editor.
Queues use meaningful columns, status/history filters, clear empty/error/loading
states and bounded MUI pagination. CTAs align consistently, not stretched across
desktop forms. Show labelled original submission fields, not JSON.
Preserve dirty drafts, block proven stale revisions and clear protected state on
lock/logout. See [Portal UI patterns](PORTAL_UI_PATTERNS.md).
