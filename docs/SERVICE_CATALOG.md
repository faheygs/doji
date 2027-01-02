# Service catalog

**Service inventory owner: Gavin Fahey. Source/release-record review: October 12,
2026.** This is the canonical list of external services and why Doji uses them.
Read it alongside the [system map](SYSTEM_MAP.md) for internal code ownership and
[current state](CURRENT_STATE_AND_GAPS.md) for release gates.

This is the navigation and responsibility map for services found in the audited
source and release records. URLs and project names are identifiers, **not access
grants**. Ask the owner for named, task-scoped access. No service's current billing
allowance, account membership or availability is guaranteed by this inventory;
dated capacity checks below qualify only their specified release.
Existing plans are not permission to incur new costs.

Staging request-speed/gateway health reads existing Cloudflare Workers observability
aggregates for `doji-orchestrator-staging` only. Source owners are
`operational-health/gateway-health.ts`, `_shared/gateway-health-contract.ts` and
`gateway_health_v1`. The **Doji Staging Gateway Health Read** token has Individual
Workers Metadata Read-Only on that Worker, expires January 7, 2027, and is stored
in Staging Edge `STAGING_GATEWAY_HEALTH_READ_TOKEN`; its recovery copy is Windows
DPAPI-encrypted at `%LOCALAPPDATA%/Doji/staging-gateway-health-token.xml`.
Two fixed aggregate queries share five seconds per existing minute check, each
limited to 16 KiB; no raw logs, new logging, browser credentials or extra timer.
`GATEWAY_HEALTH_ENABLED` and the private SQL gate default off; Staging alone is
enabled. January 1's plan check showed 0.18/50 GB ingestion and 0.04/10 GB-month
storage, with $0 projected overage; these included allowances are not hard cost caps.
Recheck capacity and renew scoped access before expiry or wider release. Rollback
disables the gate, restores the captured collector and detaches the new cache hook
while retaining history. See [qualification](releases/GATEWAY_HEALTH_STAGING_2027-01-01.md).

Slow/failed request investigation reuses that exact Worker-scoped read grant under
the independent Staging Edge alias `STAGING_REQUEST_INVESTIGATION_READ_TOKEN`.
No new provider, permission, paid capacity or logging is enabled. Source owners are
`operational-health/request-investigation.ts`, `_shared/request-investigation-contract.ts`
and `request_investigation_v1`. Four fixed queries share five seconds per existing
minute check (64 KiB and 32 groups each); only allowlisted numeric aggregates survive.
`REQUEST_INVESTIGATION_ENABLED` and its private SQL gate are enabled in Staging;
the hosted portal package is not yet released. The same January 7 token expiry
and capacity review apply. Disable its independent gate, restore the retained Edge
package and detach its SQL hook with the retaining inverse for rollback.
See [qualification and release blockers](releases/REQUEST_INVESTIGATION_STAGING_2027-01-01.md).

Staging server/sign-in health uses Supabase Management API Logs read-only access,
scoped to `ohrcupagdoilkwhecict`. `operational-health/server-health.ts` owns one
fixed five-minute aggregate query per existing minute check (five-second deadline,
16 KiB response, no retries). `server_health_v1` keeps one observation and at most
five latest failure/recovery states; employee reads reuse the authorized cache.
No raw identities, IPs, paths, messages, credentials or member content are retained.
`STAGING_HEALTH_LOGS_READ_TOKEN` is in Staging Edge secrets; its Windows recovery
copy is DPAPI-encrypted outside Git. The approved token expires after seven days:
renewal requires approved access, otherwise the UI becomes unavailable, not healthy.
`SERVER_HEALTH_ENABLED` and the private SQL gate default off and are enabled only
in Staging. No logging configuration or paid capacity was added. The provider's
log-query allowance and collection volume must be reviewed before wider release.
Rollback disables that gate, restores the captured collector and detaches only
the cache hook, retaining evidence. Worker cache hits and requests that never
reach Supabase remain outside this coverage. See the
[qualification and remaining gates](releases/SERVER_SIGNIN_HEALTH_STAGING_2026-12-31.md).

Hosted moderation reuses the existing `doji-admin-staging` Cloudflare Pages project,
Staging employee WorkOS application, Supabase project and isolated Ably application.
Source owners are `web/apps/admin/src/review`, the admin package scripts and
`infra/portal-identity`. Workflow/recovery gates are Staging-only; no new service,
secret, provider collection, queue or polling loop is added. Proxy secrets remain
in the protected Cloudflare environment; SQL/runtime credentials remain in Staging
server secrets, never browser code. Deployment requires exact-head quality checks,
unchanged bindings and a healthy rollback deployment. Recovery history/evidence
must survive rollback. Production promotion is held while other portal sections
remain unfinished; the new artifact contains no production package.

Staging HR preparation reuses the employee runtime, private Postgres schema and
existing directory-hint Ably channel. `employee-hr-contracts.mts` and
`employee_hr_v1.sql` own bounded 50-record reads and atomic versioned saves. No
provider account, mail, secret or permission expansion is introduced. Dev and
hosted Staging are enabled and qualified through employee login and cross-tab
updates after PR #154; production remains disabled. Existing server-secret storage
is unchanged. Wider release requires separately approved capacity/isolation and
workflow qualification. Rollback restores the retained Pages deployment, disables
HR, revokes its bridge and restores the captured employee runtime while retaining
HR records/receipts. See [qualification](releases/HR_FOUNDATION_STAGING_2027-01-01.md).

Employee directory uses the same Staging Postgres, employee runtime
and isolated Ably account, owned by `employee-directory-contracts.mts` and
`employee_people_v1.sql`. Server secret storage is unchanged; no new key or service
is created. The existing `staff:access:*` key scope covers the exact employee-safe
`staff:access:people` channel. Capacity is 20 employees per page and one ID-only
hint per relevant work update, on the existing socket. Dev and hosted Staging
directory, work-detail and reporting-line updates passed without refreshing after
PR #156. The owner waived ordinary-employee/self-change browser acceptance,
recorded as skipped. Production remains disabled; see the
[qualification and limits](releases/EMPLOYEE_DIRECTORY_STAGING_2027-01-01.md).
Rollback disables the directory, revokes its
bridge, removes only its new triggers and restores the captured employee runtime;
HR records and employee accounts remain intact.

Staging access management reuses that employee runtime, restricted SQL login and
isolated Ably application. `employee_access_v1` and `employee-access-contracts.mts`
own atomic role replacement, audit receipts and membership-only groups. Exact
personal/directory channels reuse the existing outbox relay, at one directory hint
per membership change and personal plus directory hints per access change. Reads
remain bounded; no recurring polling, new service, provider account or mail
integration is enabled. Existing server-secret locations are unchanged. The runtime
and SQL gates are Staging-only; hosted UI remains separately gated. Disable admission
and restore the captured runtime for rollback, retaining access outcomes, groups
and audit receipts. On December 16, separate owner approval added only
`staff:access:*` to the existing Staging `staging-runtime` key (`eVKl2g.pmnIEA`)
resource restrictions, preserving capabilities, other resources and key material.
Fresh access/group hints published on their first attempt and updated open Dev tabs.
Browser grants remain exact-channel, subscribe-only. Provider rollback removes only
that added resource after disabling the feature; never revoke the shared Staging key.
Target-employee session revocation remains a separate acceptance gate. Live evidence is tracked in the
[access record](releases/EMPLOYEE_ACCESS_STAGING_2026-12-16.md).

First-to-Doji reads and lifetime awards reuse the existing environment-specific Supabase database,
private winner ledger and standard tier Sparks path; no new service, credential,
job or push path is added. Source owners are `member_first_doji_v1*` and
`first_doji_badges_v1*` in `supabase/overlays`. Private Staging qualification and
retaining rollback evidence are outside Git under `2026-11-10-first-doji-badges`.
The mobile candidate permits these reads only with matching environment, release
channel and database bindings. The approved production candidate uses the existing
production Supabase/EAS/Sentry services and protected credentials, with no new
service or resource. First-Doji and economy v2 were separately qualified and enabled
prospectively in production November 12 at 05:19 UTC; Staging economy activation
was November 11 at 19:21 UTC. Source defaults remain off. Rollback retains balances,
winners and receipts; no new job, provider or credential is involved. Production
1.0.14 is available publicly on the US App Store and in the existing Google Play
closed Alpha audience. Minimum-version policy is platform-specific in Supabase,
not a store submission or silent install. See the
[distribution and rollback record](releases/README.md#november-14-production-distribution-and-repository-closeout).

Independent monitoring preparation adds no service: `scripts/monitor-check.mts`
is an unscheduled one-shot probe for a separately approved external runner. Its
environment-specific `MONITOR_CHECK_SECRET` belongs only in protected Edge
and runner secrets, never mobile, Pages or Git. The key can read only a fixed
heartbeat projection, not incidents or member data. Worker/Edge
`MONITOR_HISTORY_ENABLED`, private SQL capture and employee `monitorHistoryEnabled`
all default off. Local parity additionally requires staging-only
`ADMIN_DEVELOPMENT_MONITOR_HISTORY_ENABLED` in protected Edge configuration and
the permission-checked development SQL route. No browser key is introduced.
The staging-only key is provisioned in protected staging Edge configuration;
its recovery copy is ACL-restricted outside Git. The narrow staging Worker/SQL/Edge
reporting path is enabled and verified at `6632592`; staging employee/development
history reads are enabled at PR #46's tested source. Production remains unchanged.
See the [receipt and retaining rollback](releases/README.md#november-4-staging-evidence-reads-and-monitor).
Sentry monitor `10858429` is enabled in `doji-staging` with a rotated scoped read
key and natural authenticated checks. Support supplied a free seat for its
entitlement bug; November 4 billing showed Developer plan, two seats (one gifted),
$0 additional spend and no payment method. The gifted credit ends November 28;
verify the included seat works before expiry, without authorizing paid capacity.
Owner-only alert `6292687` recorded four triggers across two separately approved
assertion-failure/recovery drills. Both recovery emails arrived; neither failure
email was found in Gmail, including Spam and Trash. Sentry support confirmed both
were queued but filtered after recovery before mail-provider handoff. The owner
accepted this designed behavior on November 5; no threshold change or additional
drill is required. Short incidents may not send failure emails; retained incident
history remains distinct from inbox delivery. See the
[support closeout](releases/README.md#november-5-sentry-notification-closeout).
Production and extra spending remain excluded. The protected heartbeat
endpoint returns non-success for stale/missing/unhealthy observations so an HTTP
monitor cannot mistake a working Edge route for a working collector.

The approved staging Sentry history importer is enabled at PR #48's tested source. It uses
the existing one-minute collector and the same included monitor, not another service
or timer. The separate **Doji Staging Monitor Read** integration has Alerts: Read
only. Its token is installed in protected staging Edge `STAGING_SENTRY_MONITOR_READ_TOKEN`,
with an ACL-restricted private recovery copy outside Git;
the provider scope is organization-wide but runtime and staging egress pin
`doji-i0` / `doji-staging` / monitor `10858429`. No token is sent to the browser.
Sentry's [check-results endpoint](https://github.com/getsentry/sentry/blob/master/src/sentry/uptime/endpoints/project_uptime_alert_checks_index.py)
is experimental: strict parsing must fail unavailable on drift. The two-second
import verifies the exact monitor configuration before reading at most five checks.
Those two fixed GETs preserve actual source times and never substitute request time.
Empty per-check environment labels are accepted only with the verified staging
binding; monitor configuration, including its private headers, is never persisted.
Future deployment requires exact-source tests, scoped credential verification, capacity and retained
rollback. Disable `SENTRY_MONITOR_HISTORY_ENABLED` to stop imports without erasing
history; restore the prior collector package for runtime rollback. Production is excluded.
See the [qualified source and capacity receipt](releases/README.md#november-4-staging-sentry-history).

Prepared mobile workflow reporting uses existing Supabase only. Binary flags
`EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED` and `_ENVIRONMENT` default off; they are
not secrets. Edge `MOBILE_WORKFLOW_REPORTING_ENABLED`, exact `DOJI_ENVIRONMENT`
and private SQL capture are independent gates. Project Auth verifies each member
bearer; service credentials remain in protected Edge configuration. No raw user,
answer, media, query or error payload enters counts. SQL retains at most 1,440 hourly
aggregate rows and 65,536 salted admission slots; collisions/rate limits drop
observations, never block member actions. Data is device-reported and incomplete.
The approved Staging v2 diagnostic path additionally bounds private retry receipts
to 65,536 slots and failure/recovery journeys to 4,096 slots with 24 events each.
The read projects the latest 25 failed journeys received within 30 days; this is
a read window, not guaranteed deletion at day 30. Actor hashes remain private.
Approved Staging Dev additionally uses the existing device AsyncStorage for a
32 KiB, 24-hour diagnostic outbox. Local account fingerprints fence delivery;
acknowledgement/account change removes saved data. Expired data is never sent
and is removed on the next runtime wake if the OS suspended expiry cleanup.
This adds no provider or native module; disabling Dev reporting stops transport.
The Staging account-monitoring extension reuses this Supabase service, credential
storage and fixed-capacity history. `account_monitoring_v1` separately gates fixed
account/session/profile outcomes; source owners are `lib/accountMonitoring.ts`,
`lib/sessionRefreshMonitoring.ts` and `infra/portal-identity/account-history-read.mts`.
Its pre-login buffer is memory-only, at most 24 events/15 minutes, delivered only
after member authentication. Account history reads at most 25 attempts from the
same 4,096 slots. No provider auth logs, credentials or profile values are collected.
Rollback disables this extension and restores ingestion/reader definitions while
retaining evidence and the submission-only filter. See the
[Staging qualification](releases/ACCOUNT_MONITORING_STAGING_2026-12-18.md).
Existing Supabase Auth, Edge and secret storage are unchanged; no new provider,
credential, paid tier or member command is introduced. The retaining rollback
disables v2 capture and restores the saved reader; captured function packages
provide independent runtime rollback. Production remains unchanged. See
[Staging qualification](releases/SUBMISSION_REPORTING_STAGING_2026-12-18.md).
`buildMobileWorkflowStagingEdge` packages only this function with staging-only
egress. Employee `mobileWorkflowReadsEnabled` and
`ADMIN_DEVELOPMENT_MOBILE_WORKFLOW_READS_ENABLED` independently gate the prepared
Operations/MFA and staging-persona aggregate read/display integration; values remain
in protected runtime configuration, never browser credentials. No new service or
query timer is added. Staging read bridges and runtime flags are enabled; bounded
synthetic SQL acceptance rolled back all fixtures. The newer `8249743` staging
release passed package/receipt and hosted verification; the historical failed
run's cause remains unknown. See the current staging receipt above.
Staging Edge/SQL capture was enabled for the approved December 17 device qualification.
Its deployed package exactly matches reviewed main `64d4c86`; Dev capture requires
the explicit `--report-workflows` option. Ordinary Dev and binary profiles stay off;
production and native builds remain separately gated. The included Free allowance
was checked before enabling (17,159/500,000 invocations; 0.169/5 GB egress).
Disable the Edge flag and private SQL setting to stop capture without deleting counts.
The standalone staging ingestion endpoint was originally deployed at reviewed source `2872e18`.
The separately approved temporary Email provider allowed two synthetic real-Auth
accounts to exercise both platform batches, replay/rate/authorization checks and the
bounded server projection. Email sign-in and both capture gates were restored off;
public signup/anonymous sign-in stayed off. The accounts and synthetic counts were
removed; original contracts/identities and zero counters were verified.
Existing secret digests and ten unrelated function code hashes are unchanged.
The original deployment stored the non-secret reporting gate as false; the current
December 17 Staging enablement above supersedes that state. Private original
artifact, baseline, hold and acceptance evidence are under
`Doji/staging-backend/2026-11-05-mobile-ingestion`, outside Git. Rollback keeps Edge/SQL
capture disabled and retains the installed endpoint/evidence; no prior endpoint existed.
See the [capacity and qualification receipt](releases/README.md#november-5-staging-mobile-ingestion-qualification).

The hosting/product rows describe established integrations, not a claim that every
feature is enabled. Prepared/gated, legacy and development-only uses are explicitly
called out below. Account administration belongs to the owner; engineering access
is granted per service and environment, never inherited from an admin-portal role.

## Hosting and product operations

Employee access qualification uses one owner-approved, Dev/Staging-only test identity
in the existing shared WorkOS employee directory, with no production application grant.
Its original Temp credential is missing. The owner-run replacement is saved with
owner/SYSTEM-only access at `%LOCALAPPDATA%/Doji/staging-test-accounts/open-session-reviewer.private.json`;
its password-reset status remains unconfirmed and must not be treated as a verified login.
No invitation/email integration or new service is enabled. Normal password/MFA and
existing capacity limits apply; remove its Staging roles after testing while retaining
audit history. See the [access qualification record](releases/EMPLOYEE_ACCESS_STAGING_2026-12-16.md#dedicated-affected-session-test-identity).

| Service | What Doji uses it for | Dashboard and identifiers | Source or evidence |
| --- | --- | --- | --- |
| GitHub and GitHub Actions | Monorepo source, PRs, protected main, quality CI; admin-only Pages release workflows | `faheygs/doji`; main-only `admin-staging`/`admin-production` environments, owner production approval | [.github/workflows/quality.yml](../.github/workflows/quality.yml), [release setup](LOCAL_DEVELOPMENT.md#admin-deployment-workflow); staging and owner-approved production Pages promotion verified |
| Supabase | Postgres, member Auth, Storage, Edge Functions, Vault and protected database APIs | [Project dashboard](https://supabase.com/dashboard/project/tvixsmqxotuvyjqzmjla); project `tvixsmqxotuvyjqzmjla` | `supabase/`, `lib/supabase.ts`, `types/database.ts` |
| Supabase staging | Isolated development database and Storage; synthetic fixtures, not a production clone | [Staging dashboard](https://supabase.com/dashboard/project/ohrcupagdoilkwhecict); Free org `doji-staging` (`fjpnwsnnrbjsdvilesmn`), Canada Central | Same `supabase/` contracts; [verified baseline and gates](releases/STAGING_DATABASE_BASELINE_2026-10-14.md) |
| Cloudflare DNS and Pages | DNS for Doji web properties; independent public/admin/business artifacts | [Dashboard](https://dash.cloudflare.com/); Pages `doji-site`, `doji-admin`, `doji-business` | `website/`, corresponding release records |
| Cloudflare Workers and Durable Objects | Member gateways, one-shot event alarms, relay, push coordination, maintenance and health | Worker `doji-orchestrator`; `https://doji-orchestrator.faheygs.workers.dev` | `infra/doji-orchestrator/wrangler.jsonc`, `src/` |
| Staging Worker and Edge | Enabled lifecycle/relay/error capture and one-minute health observations; email/push sending off | Worker `doji-orchestrator-staging`, five independent objects; Supabase `ohrcupagdoilkwhecict` | `wrangler.staging.jsonc`, `src/staging.ts`; `scripts/build-staging-edge.mts` wraps eight handlers with an outbound guard; [receipt and rollback](releases/STAGING_DATABASE_BASELINE_2026-10-14.md#staging-backend-foundation) |
| Cloudflare Turnstile | Server-validated abuse protection for public safety and business admission | Exact host-scoped widgets in Cloudflare | `safety-removal`, `business-auth`, dedicated frontend configs |
| Ably | Capability-scoped realtime invalidation, not a database | Account `ci6PMw`: existing `Doji` app `BBDaog`; isolated [Doji Staging](https://ably.com/accounts/ci6PMw/apps/eVKl2g) app `eVKl2g`. Same Standard subscription, owner-approved metered usage; no second subscription. Staging relay, hosted cross-tab reconciliation and local developer channel attachment passed | `lib/realtimeClient.ts`, `realtime-token`, relay and employee/development resource signers. Staging server key: staging Supabase `ABLY_API_KEY`, owner-restricted recovery configuration; never client bundles or Git |
| WorkOS | Independent employee and business identity/password/MFA behind Doji-owned portal UI | [Dashboard](https://dashboard.workos.com/); employee staging/production share a directory with separate applications; business identities remain independent | `infra/portal-identity/`, owned-auth/onboarding records |
| Resend | Transactional email: member moderation notices, admin operational alerts, owned business password recovery and separately gated application notices | [Dashboard](https://resend.com/); business sending domain `mail.dojipro.com`; business sending key separate from shared email key | [Relay sender](../supabase/functions/relay-domain-events/index.ts), [admin sender](../supabase/functions/send-admin-email/index.ts), [business recovery](../infra/portal-identity/business-owned-recovery-email.mts), [application sender](../infra/business-email/dispatch.mts) |
| Cloudflare Email Routing / dedicated safety email API | Inbound support forwarding and selected employee-address forwarding; a separate narrow sender delivers urgent safety-intake alerts | Cloudflare account email configuration; owner approves exact destinations | [Safety transport](../supabase/functions/_shared/safety-removal-cloudflare.ts), [email release record](releases/CLOUDFLARE_SAFETY_EMAIL_2026-09-28.md); not general mailbox hosting |
| Expo and EAS | Native development builds, cloud build/signing, store submission and legacy push fallback transport | [Project](https://expo.dev/accounts/faheybaby/projects/doit-challenge-app); project `064b68b6-f138-4962-8aeb-f00970ba39c8` | `app.json`, `eas.json`, `.easignore`, `scripts/verify-build-env.mjs` |
| Apple Developer and App Store Connect | Bundle/signing, APNs credentials, TestFlight, review and iOS distribution | [Developer](https://developer.apple.com/account/), [App Store Connect](https://appstoreconnect.apple.com/); app `6768727326` | `docs/APP_STORE_RELEASE.md`, mobile release records |
| Google Play Console | Android signing/distribution, closed testing and production-access review | [App console](https://play.google.com/console/u/0/developers/6661342012009308283/app/4972908027141050312); Alpha track `4699325792611215201` | `docs/GOOGLE_PLAY_RELEASE.md`, Android 23 record |
| Firebase and Google Cloud | Android native FCM push; service identity/IAM | [Firebase](https://console.firebase.google.com/); production `doji-connect`; isolated `doji-staging` on Spark, no billing upgrade | Production `google-services.json`, `_shared/fcm-push.ts`; staging client file retained privately, delivery/signing not yet qualified |
| APNs | Native iOS remote notification transport | Apple-managed provider; no separate app inbox | `_shared/apns-push.ts`, installation registration |
| Sentry | App/Worker errors, bounded diagnostics and source maps; portal health read | [Sentry](https://sentry.io/); organization `doji-i0`, app project `react-native` | `app/_layout.tsx`, `lib/apiFailureTelemetry.ts`, Worker `sentry.ts`, employee health |

The app's bundle identifier and Android package are both `com.doit.challengeapp`.
Prepared development/staging variants append `.development`/`.staging`, reuse the
existing EAS project with separate `development`/`preview` configuration, and select
the existing staging Supabase, Worker, Ably and Sentry services. The separately
approved Firebase staging project/Android clients, Apple development/staging App IDs under team
`HUG35JPQGG`, and GitHub main-only owner-approval environment now exist. EAS
development/preview client values are verified staging-only; each environment's
Firebase file contains only its own app client. Production values are preserved and its upload credential is
no longer shared with test environments. The approved `Doji staging mobile source maps`
token has organization-wide `org:ci` upload/release/code-mapping rights and is stored
only as secret `SENTRY_AUTH_TOKEN` in EAS development/preview. Builds target
`doji-staging`; the approved Android staging build's source-map upload passed,
but device-error symbolication remains unqualified. Rollback removes this staging
binding and revokes only this token, never the production credential. EAS holds separate
default Android development/staging signing keys, verified distinct from production;
owner/SYSTEM-only backups and binding receipts are outside Git under
`Doji/mobile-staging/2026-11-05/android-signing`. Production signing metadata is unchanged.
Separate iOS Dev/Staging ad-hoc profiles reuse the existing team distribution
certificate and permit only the owner's confirmed iPhone; the downloaded IPAs
were checked against that exact device allowlist. No TestFlight group, certificate
rotation or push-provider key was added. Protected EAS holds signing material;
artifact/signing receipts stay under `Doji/mobile-staging/2026-11-06` outside Git.
The owner-approved November 6 build batch passed exact-main CI and checked fresh
included credits before each launch, with no retry or additional spend authorized.
See the [build receipt](releases/README.md#november-6-mobile-development-and-staging-builds).
Staging Supabase password access is enabled. Of the two Auth-only test fixtures,
`mobile-one@test.invalid` was removed after missing consent blocked profile creation;
`mobile-two@test.invalid` remains unchanged. Restricted receipts are in the adjacent
`member-accounts` directory; removed-account credentials are not reusable logins.
Anonymous access remains off; fixture creation sent no mail. Staging signup now
accepts ordinary test emails without confirmation, matching production's verified
setting. The original minimum-age hook is bound directly; the alias wrapper is
retained but inactive. The owner confirmed iPhone Staging signup. Existing Resend
SMTP and exact Dev/Staging redirects are unchanged; signup needs no email delivery.
Recovery/email-change recipient safety remains unqualified. API sign-in/refresh/logout did not
qualify native onboarding or workflow acceptance. Protected build-runner
credentials remain pending. Staging public client values belong in
approved local/EAS environments; build tokens and signing files stay protected in
EAS/provider stores, never public variables or Git. The separately approved internal
builds do not enable delivery or upgrade a plan. Capacity, hosted acceptance, retaining rollback
and explicit build/delivery approvals are required; see [mobile staging](MOBILE_STAGING.md).
The November 5 Resend check found Free transactional usage 0/3,000 monthly and
0/100 daily, pay-as-you-go off, and `mail.dojipro.com` verified. A dedicated
`Doji mobile staging auth` sending-only key for that domain was created and saved
in protected staging Supabase Auth SMTP, never Expo/client config. Its transport is
`smtp.resend.com:465`, with `Doji Staging <staging-auth@mail.dojipro.com>` as sender.
Activation sent no mail. Rollback disables custom SMTP and revokes only this key.
Existing admin/business/production credentials remain separate and unchanged.
Store listing branding is Doji Connect; installed app branding is Doji. Refer to
current consoles before deciding availability, review state or enforcement.

## Responsibility boundaries and usage status

The social phone-alert expansion reuses the existing Supabase outbox, Ably
and APNs/FCM relay; it adds no subscription or timer. Its separately approved
Staging qualification has dedicated provider credentials, described below.
`social_phone_alerts_v1`, additive defaults, both trailing-batch layers and snapshot
dismissals are qualified and enabled in production as of November 17 03:34 UTC.
Settings availability is independent of delivery, and saved opt-outs remain
authoritative without profile rewrites. The production relay v77 package preserves
existing email/business behavior; all existing APNs/FCM keys and configuration
digests are unchanged. The exact 13-file runtime, 17 other functions, capacity,
permissions, concurrency and retaining rollback passed verification. Staging iPhone
and emulator comment/late-friend delivery are recorded separately; physical Android
performance is not established by emulator acceptance. See the
[production receipt](releases/README.md#november-17-production-notification-backend).
Rollback disables the private social delivery gate, reverses comment/history/late
layers in their retained order, then restores the prior relay; preserve pending
sources, acknowledgement history and provider claims. No new resource, subscription,
provider credential or scheduled job was added.
Existing server-only secret storage and production/staging account isolation remain
unchanged; backend source completion does not authorize phone sends.

Staging push credential preparation is complete: Apple team `HUG35JPQGG` has
`Doji Staging APNs` / `23TW3P7LRW`, restricted to the single topic
`com.doit.challengeapp.staging` using Production transport for ad-hoc signing.
Google project `doji-staging` has `doji-staging-push@doji-staging.iam.gserviceaccount.com`
with only Firebase Cloud Messaging API Admin and one private key. Spark remains
$0/month; no billing upgrade, existing-key replacement or production grant occurred.
Owner/SYSTEM-only recovery files are under the private
`Doji/staging-backend/2026-11-14-social-notifications/push-credentials` directory.
They are installed in Staging Edge secrets and never belong in EAS public
configuration. The source owner is `_shared/staging-push-egress.ts`, installed only
by the Staging relay packager. `STAGING_PUSH_ENABLED` defaults off; approved-device
SHA-256 hashes, exact Staging bindings, bounded payloads/TTLs and no redirects fence
provider requests. Other handlers and Expo push remain denied. Additional devices,
receipt/navigation/opt-out qualification and broader activation remain gated. The relay
package omits the shared test-email grant even if project-wide email settings are
enabled; only the separately approved push grant can expand its outbound access.
Recheck
capacity before activation. Rollback disables this gate and social delivery,
restores the retained relay, and retains claims; revoke only these keys if needed.

| Need | Service responsible | Status / what it does not own |
| --- | --- | --- |
| Member login, recovery, authoritative data and private media | Supabase Auth, Postgres and Storage | Current member boundary; WorkOS must not replace it. RLS/RPCs, not browser roles, authorize data. |
| Employee/business login and authenticator MFA | Separate WorkOS realms plus Doji's portal runtime | Current integration. Doji owns portal presentation, approval, permissions and session enforcement; WorkOS identity alone does not grant workspace access. |
| Public/admin/business websites | Cloudflare Pages (`doji-site`, `doji-admin`, `doji-business`) | Separate release artifacts. Vite/Next are build frameworks, not separate hosting vendors; the public Next site is a static export. |
| DNS, abuse protection and server coordination | Cloudflare DNS, Turnstile, Workers and Durable Objects | Separate Cloudflare products with separate responsibilities. One-shot alarms own challenge transitions; push delivery does not. |
| Connected-client updates | Ably | Identifier hints trigger authorized reads; Ably is not database truth. Staging staff workflows use isolated app `eVKl2g`; health broadcasts are disabled in favor of cached reads in both environments. Business realtime remains gated. |
| Background phone notifications | Apple APNs and Firebase Cloud Messaging (FCM) | Primary native transports from the committed outbox. Expo push is only a bounded older-client fallback; acceptance by a provider is not proof the phone displayed an alert. |
| Build and distribute the native app | Expo/EAS, Apple Developer/App Store Connect, Google Play | EAS builds/signs/submits approved artifacts; Apple/Google own store review and distribution. A Git merge does not update installed apps. |
| Errors and diagnostics | Sentry | App/Worker reporting and source maps; bounded Sentry reads inform portal health. Not a complete uptime monitor or proof every user action succeeded. |
| Workflow counts and scheduler retention | Existing Supabase Postgres/Edge; no new vendor | `workflow_health_v1` and `_shared/workflow-health.ts`; exact environment binding. Staging observations and hosted/local reads verified; staging pruning disabled after acceptance. Production observations, employee read and 30/90-day scheduler retention enabled October 31 within existing capacity. Flags live in protected Supabase Edge bindings/private database settings; employee packages explicitly enable `workflowHealthEnabled` using existing restricted portal credentials. Local aggregator remains staging-only; no browser keys. Fixed hourly slots/latest receipts, not full user-action analytics. [Production acceptance and retaining rollback](releases/README.md#october-31-backend-monitoring-and-retention); [staging qualification](releases/STAGING_DATABASE_BASELINE_2026-10-14.md#october-30-workflow-health-and-maintenance). |
| Application email | Resend, dedicated Cloudflare safety sender, WorkOS and Supabase Auth mail paths | Different message families and credentials; see the routing table below. Business automatic application-mail capture/sending/wakeup remain off in the last acceptance record. |

The cached admin-health collector and authorized hosted reads are enabled in staging
and production; health broadcasts remain disabled.
It reuses Supabase's existing operational check and private single-row
storage; no new vendor, keys or job. Collector environment/enable flags belong in
protected Edge configuration; project/enable settings are database-owner managed.
The staging development, public UI and hosted employee read gates are enabled;
hosted sign-in, automatic updates and browser-offline recovery passed after the
employee SQL-routing correction.
Runtime defaults remain off; deployed production bindings explicitly enable the cache.
Summary/detail reads reuse restricted portal SQL credentials and add no browser secrets.
Visible Operations reconciles cached delivery/workflow data and uses the existing
per-runtime Sentry cache (60-second success TTL, bounded failure backoff), with the
existing protected monitoring credential. It does not add background Sentry collection.
Both environments were qualified within existing capacity; see the
[production receipt](releases/README.md#november-3-production-cached-health).
Rollback disables reads and capture while retaining observations.
No additional spending is approved.

Staging Platform Health additionally uses `platform_progress_v1` and the existing
`doji_readiness_v1` probe in `ohrcupagdoilkwhecict`. Purpose: latest/next Doji checks
and bounded media/account cleanup progress for authorized employees. Source owner:
`supabase/overlays`, `portal-data/platform-progress` and admin `PlatformHealthProgress`.
It reuses existing protected collector/portal credentials; no new secret or vendor.
Private database gates are enabled only in Staging. Indexed samples cap each queue
at 100 plus a sentinel within the existing collector deadline; release requires
isolated permissions, failure/recovery and rollback checks. Rollback disables the
gates and removes the snapshot hook while retaining evidence. Dev and the hosted
readiness/cleanup frontend are qualified. See the
[qualification record](releases/PLATFORM_PROGRESS_STAGING_2026-12-17.md).
The Staging-only `platform_incidents_v1` extension adds independent incident history
and bounded claim/retry explanations inside that same capture. It uses no new service,
credential, provider call or alert delivery. Five current signals and 25 history rows
bound reads; rollback disables only its hook and retains history. Dev and hosted
Staging at PR #127 / main `6282358` are qualified, including automatic employee-screen
reconciliation. No production enablement or alert delivery changed. See the
[incident qualification](releases/PLATFORM_INCIDENTS_STAGING_2026-12-17.md).

The Staging-only `platform_completion_health_v1` addition uses the same private
collector credentials and authorized cache; no new service or secret. Its source
owners are `supabase/overlays`, portal-data `completion-health` and admin
`PlatformCompletionHealth`. It checks up to 100 completion/Sparks records plus an
overflow sentinel, with indexed receipt/ledger probes inside the existing deadline.
The database gate is enabled in `ohrcupagdoilkwhecict`; Dev visual acceptance and
hosted frontend rollout remain separate. Release requires permission, reward
regression, bounded-load and failure/recovery tests. Rollback disables the hook
and removes its lookup index, retaining records and awards. See
[qualification](releases/COMPLETION_HEALTH_STAGING_2026-12-18.md).
The approved Staging-only investigation extension uses those same credentials,
cache and Operations authorization. No new service, secret or member write is
introduced. `platform_completion_investigation_v1*` and portal-data/admin
`completion-investigation` own bounded linked evidence and retained history.
Capacity checks and retaining rollback are recorded in the
[investigation qualification](releases/COMPLETION_INVESTIGATION_STAGING_2026-12-18.md).

## Development, testing and repository services

The admin release workflow reuses GitHub Actions and existing Cloudflare
Pages `doji-admin-staging`/`doji-admin`, not a new hosting service. Environment-scoped
deployment tokens belong in GitHub Actions secrets; runtime WorkOS/SQL/proxy keys
stay in their hosted stores. Separate Cloudflare account-owned Pages Write tokens
`doji-admin-staging-github`/`doji-admin-production-github` were created with owner
approval and saved only in their respective environment secrets on October 15.
They expire January 14, 2027 and grant account-wide Pages access, not provider-enforced
project isolation; staging CI and owner-approved production promotion are verified.
Review Actions artifact/runner and Cloudflare capacity before
activation; prepared code is not a cost guarantee. Releases preserve the previous
Pages deployment ID for approved rollback and stop on binding/flag drift or
inconclusive verification. They do not deploy shared/member services.

| Service or tool | Purpose and status | Evidence / boundary |
| --- | --- | --- |
| Bitwarden Secrets Manager | Restricted admin staging developer configuration; Free `Doji` organization, `admin-staging` project contains Kedd's individual development token | [Vault](https://vault.bitwarden.com/); owner Gavin Fahey. Kedd invited as User after passing CI; acceptance/confirmation and read-only project assignment pending. Two included user seats allocated; no CLI/CI integration or machine accounts. Review capacity before expansion. See [vault handling](SECURITY_AND_ACCESS.md#shared-development-vault). |
| GitGuardian | Repository secret-scanning check observed on reviewed pull requests | [Handoff audit](releases/REPOSITORY_HANDOFF_AUDIT_2026-10-12.md); integration/settings live outside the app. Not runtime monitoring or proof that no secret exists. |
| npm registry | Downloads locked JavaScript/TypeScript dependencies for local and CI builds; dependency audit metadata | Root and `web/` package/lockfiles. Not app hosting; preserve the separate lockfiles and do not upgrade automatically. |
| Microsoft Artifact Registry | CI-only official Playwright images with browser binaries and OS libraries | `.github/workflows/quality.yml` pins versions and immutable digests; anonymous public downloads, no account/secret or member data. Existing GitHub runners only. Registry failure blocks setup; never add paid capacity or skip suites. Update or revert only with matching lockfile/browser qualification; see [test handoff](TEST_SUITE_HANDOFF.md). |
| Docker Hub / Amazon ECR Public | Development/CI-only downloads of official Supabase test images; Docker Hub is selected, ECR is the previous source | `scripts/database/config.mts` pins identical verified manifests. Anonymous public reads need no stored secret or new account; registry limits fail preparation, never skip tests. No member data is sent. Reverting the registry requires the same digests; do not add paid capacity automatically. |
| ngrok via `@expo/ngrok` | Installed optional development-tunnel integration for Expo | [Root manifest](../package.json); not a production API/socket service or evidence that a tunnel is currently running. Opening a tunnel is not part of offline tests. |
| Gitleaks | Locally executed secret scanner used in the handoff audit | [Audit evidence](releases/REPOSITORY_HANDOFF_AUDIT_2026-10-12.md); a tool, not an additional hosted application backend. |

Jest, Playwright, Vitest, axe, TypeScript, ESLint, Docker/Podman, Android tooling,
MUI and TanStack Query are test/development tools or libraries, not extra hosted
production services. Their roles are in the [system map](SYSTEM_MAP.md) and
[test handoff](TEST_SUITE_HANDOFF.md). The local Android `test-lab.mts` probe tests
a Firebase Test Lab marker on an owned emulator; its name does not establish a
paid Firebase Test Lab subscription or an active cloud device-test service.

## Email systems are different things

| Path | Current responsibility | Do not confuse it with |
| --- | --- | --- |
| Resend | Service/operational mail, owned business recovery and separately gated business application mail | Employee inbox hosting or proof of delivery from an API success |
| Cloudflare safety sender | Dedicated minimal urgent-intake alerts to an approved verified destination | A general bulk-mail or employee mailbox service |
| Cloudflare Email Routing | Existing support routing; selected approach for new `name@dojipro.com` employee forwarding | A mailbox that stores mail or automatically sends replies as that address |
| WorkOS hosted email | Separate employee invitation/recovery flow in AuthKit | Supabase member password reset or a company mailbox |
| Supabase member Auth mail | Member confirmation/recovery path controlled by Auth configuration | The custom business or employee identity handlers |

The exact message routes are:

- Member moderation notices: `relay-domain-events` calls Resend; admin operational
  alerts use `send-admin-email` with Resend. Both use shared Doji email rendering.
  Prepared Worker/admin-sender changes preserve uncertain claims and record bounded
  provider outcomes; neither Sentry ingestion nor Resend acceptance proves inbox
  delivery. Deployment remains gated; no new service, credential or paid capacity.
- Business password recovery: WorkOS remains the identity authority, while
  `business-owned-recovery-email.mts` sends the Doji-owned reset email through
  Resend. The business policy requires WorkOS default reset mail to be suppressed;
  do not enable a second sender or substitute the employee/member reset flow.
- Business application/approval/setup notices: `business-application-mail` uses
  the private dispatcher in `infra/business-email/` and Resend. The
  sender is deployed, but automatic capture/sending/wakeup remain gated. A verified
  one-off test email is not permission to enable continuous sending.
- External safety intake alerts: `safety-removal-alerts` uses the dedicated
  Cloudflare sender, not Resend, with a verified approved destination and no
  submission details in the alert.
- Provider-owned verification/invitation/security email: WorkOS handles its
  employee/business message families; Supabase Auth controls member auth mail.
  Do not infer the configured SMTP transport from the visible sender address.
- Inbound support/work-address forwarding: Cloudflare Email Routing forwards to
  approved mailboxes. It does not store a mailbox or replace outbound senders.

Doji-owned email must use the logo, name, brand colors and button actions, with an
accessible plain-text alternative. Current business branding is deployed; shared
renderer changes and provider-managed templates have separate release status.
See [Email branding](releases/EMAIL_BRANDING_2026-10-11.md) rather than assuming all provider
emails are controlled by our renderer.

Dashboards: [Resend](https://resend.com/), [Cloudflare](https://dash.cloudflare.com/),
[WorkOS](https://dashboard.workos.com/), [Supabase Auth](https://supabase.com/dashboard/project/tvixsmqxotuvyjqzmjla).
Provider-specific SMTP configuration and current allowances must be checked under
authorized access; this guide does not assume them from a sender address.

Employee forwarding is selected but new developer addresses are not yet confirmed
created. Ordinary replies use the destination mailbox identity. Keep application
alerts, support routing and employee forwarding separate when changing DNS; moving
MX records can affect every address on the domain. Do not share private alert
recipients or message bodies in broad diagnostics.

## Employee identity placement

The approved independent employee production environment is
`environment_01M3VE4WMDRZ1VBVS5MNVVF19J`, client
`client_01M3VE4WTBYS2XN6NZPH9EDMQD`. These are public identifiers, not credentials.
The employee runtime pins its expected origin, realm, issuer/audience and verified
subject, requires MFA, and maps to an existing internal staff identity.

The production admin browser calls same-origin `/auth/start`, `/auth/complete`,
`/auth/logout`, `/api/session` and `/api/rpc`. The Pages Worker forwards only
reviewed routes to `employee-portal-v2` with a server-only proxy key. It does not
expose WorkOS tokens or database credentials. `/identity/setup-complete` strips
provider codes and never treats a redirect as authority to grant access.

Business now uses its own live WorkOS realm through Doji-owned forms and the
business-only session boundary. Do not switch a client ID, reuse an employee directory, or
infer a production mapping from an email match. Detailed sequence and rollback:
[Account separation record](releases/ACCOUNT_REALM_SEPARATION_PREPARATION_2026-09-30.md).

## Edge function inventory

All named entrypoint folders found at audit are listed below. Presence in source
does not establish current cloud flags or deployment. `_shared/` contains helpers,
not independently deployed functions. Gateway `verify_jwt=false` means the handler
owns authorization; it does **not** mean the endpoint is unrestricted.

| Function | Responsibility and boundary |
| --- | --- |
| `schedule-daily-challenge` | Internal event preparation and exact alarm registration; orchestrator-secret protected |
| `orchestrate-doji` | Authoritative phase transition work invoked by the durable event owner |
| `relay-domain-events` | Leased transactional outbox delivery, Ably publication and eligible push work |
| `fanout-doji-push` | Bounded global launch fanout/shard work owned by durable delivery |
| `realtime-token` | Existing member/legacy employee capability issuance; not the new WorkOS browser login |
| `delete-account` | Authorized member-account deletion and evidence-safe cleanup |
| `run-data-maintenance` | Bounded retention/cleanup respecting media/evidence holds |
| `operational-health` | Protected health archive/monitor operations; not a portal presentation refresh |
| `send-admin-email` | Protected, deduplicated operational/moderation alerts through Resend |
| `safety-removal` | Public intake/status with feature/origin/Turnstile and narrow private RPC checks |
| `safety-removal-alerts` | Dedicated leased urgent-case email delivery through Cloudflare |
| `moderation-media` | Exact-object evidence/removal/revocation/restoration worker; not a general storage API |
| `business-auth` | Retained earlier Supabase business boundary; not current WorkOS login; do not reactivate as a shortcut |
| `business-realtime-token` | Prepared exact-business capability issuer; business realtime launch remains gated |
| `employee-register` | Earlier Supabase employee enrollment path retained in source; not current root onboarding |
| `employee-signin` | Earlier Supabase employee sign-in path retained in source; do not re-enable as a shortcut |
| `employee-portal-v2` | Live independent WorkOS employee gateway, durable sessions and restricted application adapter |
| `business-portal-v2` | Independent WorkOS business gateway, owned auth/recovery, application/setup/MFA and restricted sessions |
| `business-application-mail` | Private business sender; capture/sending/wakeup disabled in last acceptance record |

`employee-portal-v2` has a special release assembly that copies reviewed runtime
modules inside the function artifact. Use its release record; do not assume a raw
directory deployment reproduces that verified package.

## Worker bindings

The checked-in Worker has **five** Durable Object bindings:

| Binding | Class | Role |
| --- | --- | --- |
| `DOJI_EVENT_ALARM` | `DojiEventAlarm` | Exact prelive/activation/close chain |
| `OUTBOX_RELAY_ALARM` | `OutboxRelayAlarm` | Singleton burst coalescing and durable outbox wake/retry |
| `PUSH_FANOUT_ALARM` | `PushFanoutAlarm` | Per-event fanout progress and terminal expiry |
| `DATA_MAINTENANCE_ALARM` | `DataMaintenanceAlarm` | Self-draining bounded cleanup |
| `HEALTH_MONITOR` | `HealthMonitor` | Singleton monitored health/recovery |

The one-minute Cloudflare cron invokes health monitoring, not a recurring challenge
dispatcher. Supabase's separately approved safety-email/media jobs check due work
every five minutes. See [Safety launch](releases/SAFETY_LAUNCH_2026-09-29.md).

## Configuration placement

Staging credentials must belong only to `ohrcupagdoilkwhecict`. The owner retains
its database password. Staging employee Edge now has its own restricted SQL login,
session/admission keys and a separate application in the shared employee WorkOS
environment `environment_01M3VE4WMDRZ1VBVS5MNVVF19J`. `doji-admin-staging` Pages holds only its
staging proxy secret/endpoint/origin; preview authentication is disabled. Recovery
copies are owner-restricted outside Git at `%LOCALAPPDATA%/Doji/staging-admin`.
Bitwarden `Doji` / `admin-staging` stores Kedd's individual staging developer token;
owner MFA and free-plan capacity are verified. His invitation is sent; recipient
acceptance, owner confirmation and read-only project access remain pending. Never place server
secrets in browser environment variables. Supabase remains Free/Nano; Cloudflare uses the existing
Workers Paid allowance (no new subscription or add-on). Capacity was checked before
deployment; it is not unlimited/free hosting. Owner password/MFA login is verified.
Member signup is separately enabled as described above; business and real push
remain disabled. Current health-job enablement is recorded in current state.
The separate staging Worker and seven core guarded Edge functions are enabled with
isolated Ably. Actual timed activation/close and single-credit voting passed.
`send-admin-email` is deployed/configured as an eighth guarded handler. One approved
test email was delivered October 27; its sending gate was then disabled. Its report/health mail uses `DOJI_ENVIRONMENT=staging`,
`STAGING_EMAIL_ENABLED=true`, separate `STAGING_RESEND_API_KEY`, explicit
`ADMIN_ALERT_EMAIL`, `ADMIN_FROM_EMAIL` (`Doji Staging <verified-sender>`) and
`STAGING_EMAIL_RECIPIENTS` (JSON array of 1–5 exact approved mailboxes).
These values belong only in staging Supabase Edge secrets, never developer env
files. The outbound guard permits one allowlisted recipient per message, no
CC/BCC/attachments, a staging idempotency key, labelled subject and staging portal
links. This does not enable other email families or copy production mail credentials.

Connected monitoring: hosted employee `EMPLOYEE_V2_CONFIG.monitoring.environment`
must explicitly be `staging`; production defaults stay `production`. Its bounded
read token/project configuration stays server-side. Worker capture requires the
separate `STAGING_SENTRY_ENABLED=true` and `STAGING_SENTRY_DSN` bindings and labels
events `staging`; inherited `SENTRY_DSN`/`SENTRY_API_TOKEN` remain rejected there.
Provider/project selection, capacity and approved recipients must be verified before
deployment or sending. Staging's November 2 health-feed release enabled the existing
one-minute monitoring check. Budget up to 1,440 scheduled checks/day before retries, plus
bounded snapshot writes and authorized reads for visible admin sessions. The
November 3 cutover disabled the old health-event writes/signing.
Verify existing Worker/Edge/database/Ably capacity and disabled real delivery;
this is not a new challenge scheduler. Rollback restores the prior trigger list
and disables these staging gates,
restores the retained exact runtime packages/config and preserves delivery receipts.
The staging portal Sentry adapter uses one bounded ten-second read, at most 25
unresolved issue groups, and no automatic retry. Diagnostics exclude credentials
and raw responses; failure attempts never count as successful observations. This
does not change provider accounts, capacity, scopes or enable the health-event feed.
October 27 deployed/configured isolated Sentry project `doji-staging`
(`4512328707342336`) and `Doji Staging Health Read` (`event:read` only), without
default alert emails. A synthetic event was ingested, read and displayed in the
signed-in staging portal. Resend key `Doji admin staging` is sending-only for
`mail.dojipro.com`; one labelled email reached the owner and sending is off again.
Credentials stay in staging Edge/Worker stores and owner/SYSTEM-only recovery
under `%LOCALAPPDATA%/Doji/staging-backend/2026-10-27`, never developer env files.
The October 30 local health adapter reuses this read-only token in staging Edge
secret `ADMIN_DEVELOPMENT_MONITORING`, enabled by `ADMIN_DEVELOPMENT_HEALTH_ENABLED`.
It pins the staging organization/project/environment and reauthorizes the developer
and employee persona before returning. Hosted workflow reads use
`EMPLOYEE_V2_CONFIG.workflowHealthEnabled`. These are server bindings, not developer
configuration. Disable these read flags and restore the exact captured runtimes
before their additive SQL rollback; keep observations and audit records.
The retained, currently disabled staging health-event path requires server-only
`ADMIN_DEVELOPMENT_HEALTH_EVENTS_ENABLED`, the private staging health-revision
route and an enabled database feed. This defaults off and grants only the existing
staging Ably operations channel after fresh persona permission checks. No new app,
key or developer env value is required. The employee runtime uses
`EMPLOYEE_V2_CONFIG.healthEventsEnabled`; the collector uses
`EMPLOYEE_HEALTH_EVENTS_ENABLED`. All three remain protected staging Edge settings,
with `employee_health_private.settings.enabled` in staging Postgres. November 2
capacity checks showed 1,326/500,000 Edge calls, 42/500 MB database, and ample
existing Cloudflare allowance. The existing Ably Standard plan is unchanged;
the earlier $5/month incremental health-feed authorization is superseded by the
owner's no-additional-spending requirement. Do not re-enable health broadcasts
without a separate approval. Production enablement and new spending remain gated.
Supabase showed 929/500,000 Edge calls and 8% database quota before release;
Resend showed 8/3,000 monthly and 0/100 daily emails. Cloudflare remained within
its existing paid allowance. Sentry's Business trial has one day remaining before
reverting to Developer; no plan change was made. Its integration token has
owner-approved organization-wide issue-read permission; staging
project/environment filtering is logical, not a provider-level permission boundary.
Fresh orchestration/relay secrets live only in that Worker's secret store, staging
Edge, and staging Vault; no production credential was copied. Owner/SYSTEM-only
recovery is `%LOCALAPPDATA%/Doji/staging-backend/2026-10-25`. On October 25, staging
used 394/500,000 included Edge calls and 8% database quota; Cloudflare showed zero
usage overage with ample Worker/DO allowance. No plan upgrade was made. Disable
the health cron and `STAGING_BACKEND_ENABLED` before
the exact-function SQL inverse or removal of staging delivery secrets. Never restore
production secret stores or job rows into staging.

The explicit `dev:admin:staging-login` command uses a loopback relay to the
existing staging Pages host, not a new service or direct SQL connection. It needs
no shared secret or vault integration; the developer authenticates with their own
staging employee account and MFA. WorkOS/SQL/proxy/encryption keys remain in the
hosted server stores. Do not import them into a broadly shared developer project.

Enabled in staging only: `admin_development_v1`, the `admin-development` Edge function and
`infra/portal-identity/admin-development.mts` supply private staging authorization
for the local persona selector (`dev:admin:staging`). They reuse the existing Free
Supabase staging project, not a new provider/subscription. October 25 capacity
checks found 558/500,000 included Edge invocations and 0.041/0.5 GB database usage.
The owner's token is installed in an OS-account-restricted local env file. Kedd's
separate non-expiring credential passed live directory/session, denied-persona,
audit and revocation checks; its value is in Bitwarden, pending the scoped membership
handoff. No database-login, production or provider-key access is included.
Only hashes reach SQL. The dedicated restricted database login/config belongs in
the staging Edge secret store (`ADMIN_DEVELOPMENT_DATABASE`), not the developer
vault. `ADMIN_DEVELOPMENT_ENABLED` defaults off in source and is enabled only in
staging. Hosted WorkOS/MFA is unchanged. The login has a two-connection limit,
no direct application-table privileges and SQL parameter/error-parameter logging
disabled. Offline browser/database/rollback and live HTTP/SQL acceptance passed;
owner-browser selection/switching acceptance passed. Recovery is owner-restricted at
`%LOCALAPPDATA%/Doji/staging-admin-development/2026-10-15`; disable the Edge gate
and use the retaining SQL rollback, never reset the shared staging database.

`ADMIN_DEVELOPMENT_RESOURCES_ENABLED` is enabled only in staging. The development
gateway uses its existing server-only `ABLY_API_KEY` and built-in staging storage
service key after exact permission checks; it never uses that key for general SQL.
Media URLs expire in five minutes, subscribe-only realtime grants in fifteen.
Actual signed-image download, channel attachment and denial checks passed.
Disable this flag, restore the preserved v6 gateway, then apply the pinned resource
SQL inverse to roll back; retain fixtures/audit. Recovery is under the existing
owner-restricted `staging-backend/2026-10-25/development-resources-*` directories.

Deployed in staging: `admin_development_employees_v2` reuses this gateway/database to
select active staging employees with explicit developer directory authorization.
Only the owner's developer token currently has directory-wide access. Approved
Gavin/Kedd employee subjects have separate staging Super Admin grants; this does
not copy member identities or automatically synchronize production roles.

Connected to staging: WorkOS `Doji Admin Staging`, client
`client_01M51GRQJVKXFZ98RG21MK7J64`, shares the existing employee environment
`environment_01M3VE4WMDRZ1VBVS5MNVVF19J`. Its only callback is the staging setup
return, with eight-hour maximum sessions, thirty-minute idle expiry and five-minute
access tokens. The owner explicitly approved the dedicated non-expiring runtime
key; it is saved in `%LOCALAPPDATA%/Doji/staging-admin/runtime-shared-employee.json`
with owner/SYSTEM-only access and installed in staging Edge `EMPLOYEE_V2_CONFIG`.
It is not a developer env value or a production database credential, but it can
access the shared employee identity directory. Revoke it independently in the
staging application's API-key settings; rotate it through a tested runtime update.
The previous independent staging employee mappings are revoked and retained for
audit. Existing employee passwords/MFA are shared, not newly enrolled. The approved shared JWT
template now derives the audience from the application; production's preview
retains its existing audience. Strict client/issuer verification and the complete
HTTP session lifecycle are tested; the owner confirmed hosted password/MFA login.
Staging internal staff, business-review and privacy gates are enabled with synthetic
records. Staging realtime and one-shot lifecycle execution are enabled; business-facing
login and real email/push sending remain off.
Rollback uses the protected prior runtime/config plus the retaining shared-identity
inverse before directory-v2/v1 inverses; do not restore production settings.
AuthKit's included allowance covers the two existing identities;
no paid product, email or production deployment was enabled. See the
[staging release record](releases/STAGING_DATABASE_BASELINE_2026-10-14.md).

Only names and purposes belong in the repo. Actual secret values go into approved
environment-specific secret stores. Some public values are still environment-bound
and can route a local test to production if copied carelessly.

| Location | Names or configuration family | Rule |
| --- | --- | --- |
| Mobile `.env.local` / EAS public env | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_COMMAND_GATEWAY_URL`, `EXPO_PUBLIC_SCALE_READ_URL`, `EXPO_PUBLIC_MEDIA_TRANSFORMS_ENABLED`, `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_APP_ENV`, optional `EXPO_PUBLIC_RELEASE_CHANNEL` | Public/bundled values only; no service secrets |
| EAS build secrets | `SENTRY_AUTH_TOKEN`; remote signing/FCM submission credentials | Build/provider stores, never `EXPO_PUBLIC_*` or docs |
| Shared Worker | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, optional legacy `SUPABASE_JWT_SECRET`, `ORCHESTRATOR_SECRET`, `OUTBOX_RELAY_SECRET`, Sentry settings | No Supabase service-role key; exact allowlists/origins |
| Supabase Edge | Platform keys plus `ABLY_API_KEY`, orchestration/relay secrets, APNs/FCM credentials, `RESEND_API_KEY`, sender/alert configuration | Server-only; endpoint-specific authorization |
| Employee Pages production | `EMPLOYEE_V2_ENABLED`, `EMPLOYEE_V2_ENDPOINT`, secret `EMPLOYEE_V2_PROXY_KEY` | `doji-admin` only; preview must not inherit live credentials accidentally |
| Employee Edge | `EMPLOYEE_V2_ENABLED`, secret JSON `EMPLOYEE_V2_CONFIG`; server Storage/Ably credentials | Config includes restricted SQL, WorkOS, encryption/admission/proxy and monitoring material; never dump it |
| Local-development Edge, staging only | `ADMIN_DEVELOPMENT_HEALTH_ENABLED`, secret JSON `ADMIN_DEVELOPMENT_MONITORING` | Existing staging Sentry read token and exact project/environment; no production binding or browser/developer export |
| Business build | `DOJI_BUSINESS_*` public URL/key/Turnstile/legal versions and enabled flag | Built artifact isolated; no service key; realtime remains off |
| Admin build | `DOJI_ADMIN_*` output/public backend/feature flags and independent identity selector | Defaults do not reproduce the live root automatically; use reviewed artifact configuration |
| Safety artifact and Edge | `DOJI_SAFETY_CONFIG` public endpoint/site key; dedicated server gate/Turnstile/alert secrets | Source/preview defaults fail closed; no real submissions during UI tests |
| Database | Private realm/admission/session/RPC settings, permissions, Vault wake credentials | Feature visibility is not authorization; do not print Vault values |

Exact names come from the corresponding entrypoint/build script, not this overview.
See [Security and access](SECURITY_AND_ACCESS.md) for handling rules.

## Not current architecture or not launched

Retired production mobile environment names in `scripts/verify-build-env.mts`
(emitted as the dependency-free `verify-build-env.mjs` preinstall artifact)
include Railway/legacy API/socket, R2, Typesense and old Google-auth client IDs.
Do not restore them because they appear in old notes. Firebase for push is not
Google social login. No launched Stripe/RevenueCat business billing path is
established by this audit. Campaign, billing and business realtime flags remain
disabled in the recorded launch. WorkOS staging is not a full application staging
environment or a replacement for isolated database/storage/Worker resources.

SMS MFA/Twilio is not provisioned in the recorded current state. EAS Update/OTA
deployment is not established as an approved release path by this catalog; Expo
usage alone does not authorize publishing an update. Do not create or reactivate
any service just because its name appears in code, a dependency or a historical note.

## Keep the inventory current

Any change adding, replacing, retiring or enabling a service must update this
catalog and the affected system-map/current-state entries in the same change:

1. Name the provider/product, its exact purpose, affected app/portal and source entry.
2. Identify the owner-approved account/project/environment and dashboard, using
   public identifiers only; record where secrets belong, never their values.
3. State whether usage is current, gated/prepared, legacy or development-only.
4. Record data sent, authorization boundaries, operational dependency and failure
   behavior in the linked contract/release record; do not imply physical isolation.
5. Verify capacity/cost under separate authorization before enabling usage. Preserve
   release/rollback evidence and say which feature flags or acceptance gates remain.

When a provider setting cannot be confirmed from source, label it unverified and
obtain task-scoped access. Do not turn a documentation audit into provider changes,
email sends, cloud builds or deployment.
