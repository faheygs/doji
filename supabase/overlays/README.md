# Reviewed database overlays

These SQL sources and retaining inverses are used by the local database harness
and controlled release packaging. They are not documentation drafts and are
**not an ordered migration directory**.

- `employee_people_v1.sql`: separately gated employee-safe professional directory,
  exact self/person reads and 20-row pages. Its retaining rollback disables reads
  and removes only the new hints; no accounts, work records or HR history deleted.
  See [qualification](../../docs/releases/EMPLOYEE_DIRECTORY_STAGING_2027-01-01.md).
- `employee_hr_v1.sql`: separately gated private HR preparation and employee work
  records, bounded reads, atomic versioned saves and reporting-cycle prevention.
  No identity, access, member or delivery writes. Its retaining rollback disables
  admission and revokes the HR bridge without deleting records or receipts.
  See [qualification](../../docs/releases/HR_FOUNDATION_STAGING_2027-01-01.md).

- `gateway_health_v1.sql`: Staging-only gateway speed/outcome cache and three bounded
  latest failure/recovery states. Its retaining rollback disables writes and detaches
  the snapshot hook; no member contracts or policies change.
- `server_health_v1.sql`: separately gated Staging-only private aggregate cache
  and latest request/sign-in failure/recovery states. No member/auth functions or
  permissions change. Its paired rollback disables capture and detaches the hook,
  retaining evidence. See [qualification](../../docs/releases/SERVER_SIGNIN_HEALTH_STAGING_2026-12-31.md).

- `account_monitoring_v1.sql`: separately gated Staging-only extension of existing
  diagnostic ingestion/history. Fixed account/session/profile phases, unchanged
  member/auth contracts and existing storage/rate limits. Rollback restores public
  functions while retaining evidence and the submission-only history filter.
  See [qualification](../../docs/releases/ACCOUNT_MONITORING_STAGING_2026-12-18.md).

- `submission_reporting_v2.sql`: gated Staging-only acknowledged diagnostic
  ingestion and bounded failure/recovery history. No member command or reward
  changes. Its paired rollback disables capture and restores the original reader
  while retaining evidence. See [qualification](../../docs/releases/SUBMISSION_REPORTING_STAGING_2026-12-18.md).

- `platform_completion_investigation_v1.sql`, then `.reader.sql`: Staging-only
  extension of the installed completion monitor, default off. Adds fixed-field
  completion/receipt/ledger evidence and retained per-record failure/recovery
  history to the same cache. No new member grants, jobs or reward commands.
  The paired retaining rollback restores the captured reader and detaches history
  capture without deleting evidence. See the [qualification](../../docs/releases/COMPLETION_INVESTIGATION_STAGING_2026-12-18.md).

- `platform_completion_health_v1.sql` adds a private bounded completion/Sparks
  consistency read to the existing cache. Requires the installed economy-v2 and
  employee-health contracts. Only Staging is enabled; no member/reward commands
  change. Its retaining inverse removes the hook/index, not records or awards.
  See [qualification](../../docs/releases/COMPLETION_HEALTH_STAGING_2026-12-18.md).

- `platform_incidents_v1.sql` extends enabled Staging progress observations with
  independent incident history and bounded cleanup claim/retry explanations.
  Requires `platform_progress_v1`; no member or cleanup commands change. Its
  retaining inverse disables collection and removes only the added hook. See the
  [Staging qualification](../../docs/releases/PLATFORM_INCIDENTS_STAGING_2026-12-17.md).

- `platform_progress_v1.sql` adds disabled private readiness/cleanup probes to the
  existing employee-health snapshot insert. Requires `doji_readiness_v1` and the
  existing workflow/cache/media-ledger contracts. Its retaining inverse disables
  collection and removes only the hook. Staging qualification is recorded in
  [the monitoring receipt](../../docs/releases/PLATFORM_PROGRESS_STAGING_2026-12-17.md).
  Do not bulk-apply it or enable it through a frontend deployment.

- `employee_access_direct_save_v1.sql` permits reason-free access saves after
  `employee_access_directory_v2`, without changing permissions or member contracts.
  Its guarded inverse restores validation and retains all history. Restore the
  previous UI before rollback. Staging installation requires separate approval.

- `employee_access_v1.sql` installs disabled employee-only atomic access replacement,
  disabling, membership-only groups, audited receipts and scoped identifier hints.
  Its retaining rollback disables admission/events without deleting outcomes.
  `employee_access_staging_fixture.sql` prepares two fake-provider synthetic employee
  principals, never real provider users; `employee_access_staging_checks.sql` exercises
  deployed commands entirely in rollback. Both reject non-Staging audiences and
  are qualified by the network-disabled access database harness. See the
  [Staging receipt](../../docs/releases/EMPLOYEE_ACCESS_STAGING_2026-12-16.md).

`member_doji_contributor_v1.indexes.sql` installs the bounded editorial lookup
index concurrently; `member_doji_contributor_v1.sql` adds an authenticated,
privacy-filtered attribution read. Its rollback removes only the added read/index,
retaining editorial and member data. No existing member command or portal role
contract changes. Local synthetic qualification precedes separate hosted release.

Some are individually deployed; others remain gated. Presence here does not prove
deployment. Read current release state and the relevant release record before
changing or executing an overlay. Never bulk-apply this directory or move files
into `migrations/` merely to tidy it: that can replay already-installed changes.

Recorded November 12 production qualification covers the feed-order, profile-search,
comment-pages/reply-count, first-Doji read/badge and Sparks v2 overlays below.
Their Staging versions qualified first; production awards are prospective, with
retaining rollback and no historical backfill. See the
[production receipt](../../docs/releases/README.md#november-12-production-backend-qualification).
Do not replay these installations. This does not enable other overlays here.

- `../migrations/`: immutable ordered migrations.
- `comment_trailing_alerts_v1.sql` and its retaining inverse extend the qualified
  late-friend queue to comments: 30-second grouping, one-minute spacing, bounded
  overflow and delayed-worker deferral without discarding new comments. Requires
  the late-friend and dismissal overlays, matching relay and snapshot-aware client.
  Its guarded predecessor repair handles the recorded mixed-line-ending Staging
  bodies; all other unknown definitions fail closed. LF/CRLF input and exact
  predecessor rollback are covered by the offline social-phone harness.
  No gates or grants change. Roll this layer back first; rollback pauses delivery
  and retains queued sources, claims and acknowledgement history. Hosted tests and
  deployment remain separately gated.
- `late_friend_trailing_alerts_v1.sql` prepares durable trailing late-friend batches
  with 30-second grouping, one-minute spacing and snapshot-bounded attention receipts.
  Its guarded inverse disables delivery and retains queue/claim history. Release with
  the deferral-aware relay and updated native attention helper; source is not deployment.
  The social-phone database harness covers queuing, overflow, concurrency and rollback.
- This directory: exact SQL overlays, rollback sources and composition fragments.
- `notification_group_dismissals_v1.sql` and its retaining inverse prepare
  snapshot-bounded Dismiss/Clear, filtering acknowledged source rows before group
  counts/names and pending social phone eligibility. Requires the reviewed social
  alert foundation/defaults; qualify with the trailing overlay and updated native
  reader. Existing command arities remain intact. The social-phone harness tests
  new activity during acknowledgement, reinstall/isolation, grants and exact
  read/eligibility rollback. The inverse disables social delivery, retains receipts
  and additive commands, and requires a coordinated prior native reader when reads
  are reverted. No deployment, provider send, new job or history deletion is implied.
- `push_registration_staging_channel_v1.sql` adds the explicit `staging` release
  channel to native endpoint registration v3 without changing APNs environment,
  authentication, grants or delivery gates. Its hash-guarded retaining inverse
  restores validation without deleting devices. The offline
  `scripts/database/push-registration-channel.mts` suite reproduces the rejection,
  tests the configured EAS channels on both platforms and verifies exact rollback.
  Hosted installation is Staging-only and separately qualified; production is unchanged.
- `social_phone_alerts_v1.sql`, `.delivery.sql`, `.bindings.sql`: default-off
  preparation for grouped owner-comment and after-close friend phone alerts. Uses
  existing outbox scheduling/retention and installation claims; no provider or new
  job. Installed disabled in Staging at tested source `3e4ff2e`; production is
  unchanged. [Hosted qualification](../../docs/releases/README.md#november-14-disabled-staging-social-notifications)
  covers exact relay readback, compatibility and transactional retaining rollback,
  not provider or device delivery. Do not replay the completed installation.
  The retaining inverse disables delivery and restores exact captured delivery
  functions while preserving preference-key compatibility. Run
  `node scripts/database/social-phone-alerts.mts` for offline synthetic, concurrency
  and rollback checks. Hosted release needs exact baseline review, existing relay
  capacity, current privacy/permission contracts, staging isolation and explicit
  approved-device delivery tests. The subsequent `.defaults.sql` overlay defaults
  missing category choices on without rewriting profiles or overriding saved
  opt-outs. It also exposes settings availability independently of delivery; apply
  only while delivery is disabled. It captures both prior function bodies for the
  same retaining rollback. This follow-up is installed in Staging at tested source
  `f11c435`, with matching relay version 29; delivery remains disabled. Do not replay it.
  Staging's existing egress wrapper denies APNs/FCM and its mobile registration
  gate remains off. SQL/relay installation alone cannot qualify phone delivery;
  separately approve isolated provider credentials, exact app/device destinations,
  guarded egress and a push-enabled native artifact before real-device tests.
  Design references: [Apple notification guidance](https://developer.apple.com/design/human-interface-guidelines/notifications),
  [Android grouping](https://developer.android.com/develop/ui/views/notifications/group)
  and [FCM collapse semantics](https://firebase.google.com/docs/cloud-messaging/customize-messages/collapsible-message-types).
  Provider collapsing is not server-side rate control; the 30-second collection
  window and five-minute cooldown are explicit Doji policy, not Instagram internals.
- `member_feed_cursor_order_v1.sql` preserves the existing descending timestamp/ID
  cursor through feed hydration and JSON aggregation. Its retaining inverse restores
  the exact prior body; both refuse unreviewed/intervening bodies. No index, payload,
  permission, write or timing change. `node scripts/database/member-feed-cursor-order.mts`
  checks tied/mixed timestamps, both audiences, visibility, replay and rollback in an
  owned offline database. Recorded Staging and production installation is complete.
- `sparks_economy_v2.sql` + `sparks_economy_v2.bindings.sql` compose one default-off
  transaction. Hosted enablement is recorded above. Install in that order only after the qualified
  canonical first-Doji dependency. Captured functions, private receipts/caps and
  level high-water marks fence duplicate rewards. Its retaining rollback refuses
  intervening function changes and restores originals without erasing balances.
  See [reward policy](../../docs/SPARKS_ECONOMY.md) and the offline
  `node scripts/database/sparks-economy.mts` harness. Never backdate activation.
- `first_doji_badges_v1.sql` adds the canonical private winner/count ledger,
  prospective 1/10/25/100 tiers, completion trigger and self-count read. Only the
  new celebration read is replaced; existing commands/permissions remain intact.
  It installs disabled after `member_first_doji_v1` and uses existing tier rewards.
  Staging and prospective production enablement are recorded in current state.
  Its rollback disables awards but retains catalogue, winners, counts and rewards;
  retain the underlying read dependency. `first-doji-badges.mts` tests all kinds,
  real command races, grants, visibility, retention and rollback offline.
- `member_first_doji_v1.indexes.sql` installs the completion-order index concurrently;
  `member_first_doji_v1.sql` validates it and returns one authorized safe-profile
  first responder across kinds, audiences, blocks and moderation. The rollback
  removes only these new reads/index, never completions or awards. The standalone
  `member-first-doji.mts` harness qualifies permissions, ties and index eligibility.
  Recorded Staging read qualification does not establish large-scale latency or
  native acceptance. No hosted action is authorized by merging these sources.
- `member_comment_reply_counts_v1.sql` and its exact projection rollback are
  deployed in Staging and production. They add authorized `reply_count` to the existing v2 root/retained
  reads without changing public RPC signatures, writes, grants, jobs or indexes.
  Counts exclude blocks in either direction, pending own reports, moderation and
  nonfriends in Friends view. Exact counts scan matching replies, not a constant-time
  counter. The comment-pages harness tests 100K replies and a 50-root response;
  hosted latency/concurrency and staging acceptance are separate release gates.
  Roll back this projection before removing the underlying v2 read boundary.
- `member_comment_pages_v2.indexes.sql`, `member_comment_pages_v2.sql` and their
  retaining inverse are qualified in Staging and production. The index installs concurrently outside a
  transaction; the RPC installer refuses a missing, invalid or unexpected index.
  Separate root/reply cursors and retained-ID refresh preserve existing installed
  reads and all writes. Results cap at 50 and expose only safe fields; authorization
  filtering can examine more index candidates than the returned count, so hosted
  skew/concurrency and latency still need qualification. The offline harness
  `node scripts/database/member-comment-pages.mts` uses 100K synthetic comments,
  tied/deleted cursors, visibility denials and normal planner choices. It is also
  included in the main database suite. Before release verify live compatibility,
  index build capacity/locks and staging acceptance. Rollback removes only these
  new read helpers/index; comments, command receipts and existing RPCs remain.
- `member_profile_search_v1.sql` and its retaining inverse: Staging/production member
  discovery expansion. Indexed public display-name token prefixes join literal
  username prefixes; existing identity/block/demo/ban rules, grants and safe fields
  remain. `node scripts/database/member-profile-search.mts` verifies matches,
  permissions, bounds, index eligibility and exact rollback offline. Hosted release
  requires a verified live function/index baseline, capacity/locking review and
  staging qualification; rollback retains profiles and local app history.
- `participation_deadline_v1.sql` and its retaining inverse: staging deployed and
  qualified; production remains gated.
  Activation/recovery updates only normal pending deadlines, preserving signup-day
  grace, paid participation and terminal records. No historical backfill, grants,
  reward rules or alarm changes. `node scripts/database/participation-deadline.mts`
  reproduces the original bug and tests pre/post-activation reads, recovery, close,
  unchanged contracts and rollback in an owned offline database. The hosted rollback
  fixture passed without retained users/events or unrelated contract changes. Before
  any further release, verify its live baseline and review affected occurrences.
  Rollback restores the old function without rewriting evidence or deadlines.
- `staging_mobile_signup_v1.sql`: prepared, disabled staging-only admission for
  a configured Gmail test-alias family. Auth-admin-only execution delegates to the
  existing minimum-age hook; normal confirmation and profile consent remain required.
  Its retaining rollback closes admission without deleting accounts. Installation
  does not configure Auth hooks, SMTP, redirects or public signup. The development
  database harness verifies family/age/role boundaries and rollback offline.
- `mobile_workflow_counts_v1.sql` and its retaining rollback: default-off,
  service-only ingestion/read of fixed device-reported counts. Bounded receipt-hour
  aggregates and salted admission slots; no authoritative member/reward writes.
  Synthetic replay, rate, permission, payload and retaining rollback checks:
  `node scripts/database/mobile-workflow.mts`. No live or mobile enablement implied.
  `employee_mobile_workflows_v1.sql` adds an Operations/MFA-only read;
  `admin_development_mobile_workflows_v1.sql` adds the isolated staging-persona
  equivalent. Their inverses remove only read bridges, retaining counts/admission.
  Both are exercised by the employee-health and development database harnesses.
- `monitor_incident_history_v1.sql` and its retaining rollback: local preparation,
  capture disabled. Service-only, ordered monitor observations and keyset incident
  history; superseding a family is not recovery. Fixed heartbeat projection excludes
  incident details. `employee_monitor_history_v1.sql` adds the independently gated
  Operations/MFA read; its inverse removes only that bridge and retains evidence.
  `admin_development_monitor_history_v1.sql` and its inverse provide the exact
  staging-realm-only, permission-checked developer route, retaining history/audit.
  No producer, independent runner, deletion or alert sending is enabled. Offline
  tests: `node scripts/database/monitor-history.mts` and
  `node scripts/test-employee-health-database.mts` and
  `node scripts/test-admin-development-database.mts`.
- `../tests/` and `../../scripts/database/`: synthetic regression and
  source-only reconstruction checks.
- `admin_development_employees_v2.sql` and its paired rollback: deployed staging-only
  employee-driven impersonation upgrade over the deployed v1 adapter. No automatic
  directory-wide grants; rollback v2 before v1. Not a shared-sign-in migration.
- `employee_shared_staging_v1.sql` and its paired rollback: deployed exact staging
  realm cutover to the shared employee directory and separate application audience.
  Retains old identities/audit; rollback this before directory v2 and development v1.
- `workflow_health_v1.sql` and its retaining rollback: **staging only**, observations
  enabled; scheduler pruning disabled after synthetic validation. Production unchanged.
  Bounded lifecycle/maintenance observations and separately gated scheduler-log retention.
  Success logs: 30 days; failure logs: 90 days; active/unfinished/unknown runs and
  explicit evidence holds survive. No scheduler jobs are created or changed. See
  [monitoring contract](../../docs/REALTIME_ARCHITECTURE.md#monitoring-and-validation).
- `employee_workflow_health_v1.sql` and its paired rollback: deployed in staging, employee-only
  bounded projection of workflow health; requires `workflow_health_v1` and the
  existing independent employee registry. No member grants or data mutation.
  Deploy SQL before enabling portal runtime `workflowHealthEnabled`; disable that
  flag before rollback. Production remains gated.
- `admin_development_health_v1.sql` and its paired rollback: staging-only private
  workflow-health route with existing developer/persona permission checks. No public
  MFA bypass or direct execution grant. Disable `ADMIN_DEVELOPMENT_HEALTH_ENABLED`
  before retaining rollback; restore the captured runtime/config first.
- `admin_development_health_events_v1.sql` and its paired rollback: prepared,
  staging-only health revision route, requiring `employee_health_feed_v1.sql` and
  the shared staging employee realm. No direct execution grants or MFA substitution.
  `ADMIN_DEVELOPMENT_HEALTH_EVENTS_ENABLED` defaults off; disable it before rollback.
  The inverse removes only this route/helper and retains observations and audit.
- `employee_health_snapshot_v1.sql` and its retaining rollback: **local preparation
  only**, default off, requiring workflow health and the employee registry. One
  bounded cached delivery/workflow observation; no jobs, provider calls or events.
  SQL settings pin the project; the collector separately pins environment/URL.
  The employee bridge authorizes MFA/operations access; no direct browser grants.
  Disable public/runtime/collector gates before rollback, which disables capture/
  reads and retains the observation. Never enable alongside the
  prior health-event producer; qualify the complete replacement in staging first.
- `admin_development_health_snapshot_v1.sql` and its paired rollback: prepared
  staging-only cached summary/detail route using the existing developer/persona
  assurance and operations permission. No direct execution grant or MFA substitution.
  Disable `ADMIN_DEVELOPMENT_HEALTH_SNAPSHOT_ENABLED` before removing this route;
  apply its rollback before the snapshot rollback. Keep cache and audit evidence.

Cleanup changes paths only, not SQL definitions, grants, deployment order or
production state. Preserve evidence, leases, receipts and holds during rollback.

## Employee directory and group editing

`employee_access_directory_v2.sql` extends the employee-only access RPC with
bounded active-employee search and exact member lookup. Group create/update accepts
an empty reason; access-role changes keep their existing validation. Its paired
rollback restores the prior RPC and retains all membership/audit records. Staging
qualification: [December 16](../../docs/releases/EMPLOYEE_ACCESS_STAGING_2026-12-16.md).
