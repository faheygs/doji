# Doji realtime architecture

This is the maintained transport and consistency contract. Read
[product context](../DOJI_CONTEXT.md), [system map](SYSTEM_MAP.md) and
[current release state](CURRENT_STATE_AND_GAPS.md) alongside it.
Historical rollout steps are not instructions to replay.

## Guarantees

- Postgres is authoritative. Atomic commands commit state, receipts and outbox
  together. Socket messages contain identifiers, never trusted application rows.
- Participation is authorized by server time: ten-minute normal window, existing
  signup-day exception and atomic paid buy-in. Push and phone clocks own none of it.
- Each daily event has a durable pre-live/activation/close alarm chain. There is no
  recurring due-event poller; close registers the next event.
- Foreground, reconnect and route entry reconcile authorized state after missed
  events. No recurring handset or general portal polling; the separately gated
  cached admin-health summary is the bounded exception described below.
- Member Supabase Auth and independent WorkOS employee/business identities remain
  separate. Member authorization never depends on portal roles or availability.
- Existing shared infrastructure has residual contention/failure risk. Shared
  changes need explicit impact approval, member regressions and retaining rollback.

## Command and relay path

Mobile `useActionIntent` is account-lifetime-fenced, memory-only recovery under the
non-persisted `actionIntent` query family. In-flight identical taps join one promise;
uncertain writes retain input/key across remounts for explicit retry. Foreground and
reconnect never send them. Automatic command retry is limited to the existing
technical registration/notification-receipt allowlist, not purchases or submissions.

1. A client sends an allowlisted atomic RPC with its stable command key.
   The member gateway forwards the caller's JWT/RLS context, not service-role access.
2. Postgres authorizes, serializes the intent, commits state and a durable receipt,
   and writes identifier-only outbox rows in the same transaction.
3. The gateway wakes the singleton relay after confirmed commit. Transactional
   `pg_net` is the independent durable fallback. Wake failure does not turn a
   committed command into a failed command.
4. Every wake joins one in-memory drain, installs crash recovery and records a
   rerun latch. Finishing work rechecks that latch around alarm cleanup so a
   concurrent wake cannot be acknowledged and stranded.
5. Bounded claims prioritize critical/user-visible realtime over push-only backlog
   and internal fanout. Ordered channel batches publish before optional push work.
6. Durable publication markers, leases and terminal delivery claims govern recovery.
   An aborted HTTP response or empty later claim does not prove remote work stopped.

Current relay limits: 100-row claims, 16 bounded workers, up to eight pages per
turn, 30-second crash recovery, five-second normal upstream budget and twenty-second
recovery budget across headers/body. Uncertain invocation recovery retains the
150-second lease-expiry recheck. Independent friend-channel batches contain at most
100 channels. No-push leases complete in a set-based command.

Separate committed actions cannot share a published invalidation. Profile hints
may coalesce only within their originating transaction. Empty conflict updates do
not create another wake.

Commands do not automatically retry consequential writes. Where replay is supported,
reuse the exact actor/payload/key and durable receipt. Validation/authorization/business
errors are not transient. A successful receipt followed by failed refresh is still
a confirmed command. Query cancellation is not server rollback.

Mobile profile-setting writes share `lib/profileUpdate.ts`: one frozen patch/key,
explicit uncertain retry, and an account-lifetime fence before transport and
after acknowledgement. Photo retries reuse the uploaded URL. Profile, appearance,
notification and onboarding screens expose the same recovery control; failed
ownership reads cannot silently erase an accent. No automatic retry is added.

Mobile gateway attempts enforce their existing 12-second deadline across fetch
and body waits even if native cancellation is ignored. Late completions cannot
turn a timed-out attempt into UI success. Received HTTP rejections remain failures;
the existing keyed/idempotent retry allowance is unchanged. Command session lookup
and 401 refresh each have an eight-second caller deadline. Auth failures settle as
command errors without replaying the write; late credentials cannot resume it.
This does not cancel Supabase's shared session lifecycle or establish device latency.
The local-development direct RPC fallback also bounds response observation to twelve
seconds and requests native cancellation, without retrying or claiming rollback.
Foreground return checks elapsed deadlines before accepting late results even if
native timers have not resumed. Account-bound command success is fenced after identity changes on both transports;
this does not enable direct fallback in production or bypass the configured gateway.

## Challenge and scale boundaries

The separately gated economy v2 candidate computes awards inside existing server
transactions using private unique receipts, member/occurrence social caps and
level high-water marks. It reuses balance/profile hints; no client reward minting,
extra channel or polling is added. Its first-place bonus uses the canonical
first-Doji ledger, not a personalized read. Lifetime win progress emits the existing
ID-only `badge.updated` hint; client progress integration is separately packaged.
Rollback retains balances and duplicate fences. See [economy policy](SPARKS_ECONOMY.md)
for qualification and activation gates.

Pre-live occurs twenty minutes before activation and advances active-feed identity
without revealing the challenge or deleting old participation/content. Activation
stamps authoritative deadlines; occurrences materialize lazily per member.
Pending normal occurrences follow the shared close; signup-day and paid exceptions
retain their own deadlines regardless of whether the read preceded activation.
Countdown text must not clamp those longer deadlines to ten minutes. Release state
and remaining physical-device acceptance are tracked in the current-state guide.
Poll activation ensures its unique system-owned feed card after retention and
before the activation outbox event, in the same transaction. Scheduling-time cards
are not durable across intervening activations; voting must never depend on them.
Re-registering an event re-arms its alarm even if phase state already exists.

Activation does not scan all accounts. Push planning uses only occupied recipient
partitions, up to 128; recipient pages are bounded to 500 accounts. A durable fanout
owner advances active shards until completion or immutable launch expiry.
Expired unfinished work is terminalized and monitored.

Poll, engagement and occurrence totals use 128 fixed write shards. Global summaries
sum those shards; friend reads traverse only the capped accepted-friend graph.
Interactive social writes enqueue bounded fanout work, never synchronously expand
every recipient or call push providers.

Scale-read gateways verify the member JWT and preserve RLS authorization. Source
uses account-scoped response caches, request-owned upstream I/O and a six-second
whole-read budget, including authentication, cache and response-body waits. JWKS
caching retains only completed public-key data for five minutes, not pending I/O.
Phase-specific failures omit tokens, bodies and member identifiers. See current
state for the deployed version and rollback. Configured scale mode fails
closed rather than stampeding Postgres via a silent fallback.
Load models are throughput budgets, not proof of provider capacity or 100k readiness.

## Member subscriptions and cache reconciliation

Ably is the sole current handset socket transport; do not add parallel Supabase
Postgres Changes subscriptions. An account-bound client closes on identity change.
Authorization requests batch mounted post IDs and verify returned capabilities.
Tokens grant exact authorized channels for fifteen minutes, never `post:*`.

| Channel | Meaning / audience |
| --- | --- |
| `doji:global` | Pre-live, activation and close identifiers |
| `feed:public` | Coalesced Everyone-feed membership hints while focused |
| `post:{uuid}` | Mounted unlocked post/thread engagement and poll hints |
| `leaderboard:global` | Coalesced rank/XP/public presentation hints while focused |
| `user:{uuid}:events` | Private occurrence, social, profile, economy and notification hints |
| `moderation:global` | Authorized staff moderation hints |
| `staff:workflow:{area}` | Authorized employee work-area hints |
| `profiles:global` | Retired; never restore all-account profile broadcast |

Local admin impersonation signs subscribe-only grants for the selected staging
employee's authorized channels using the isolated staging Ably app. Its distinct
developer proof is not hosted MFA. Persona switching closes session-owned sockets
and fences late grants; revocation denies new grants but issued tokens keep their TTL.

Mounted post subscriptions are reference-counted and released when their last
consumer leaves. Initial attachment rewinds ten seconds of identifier hints to
close the read/attach gap. Initial capability requests collect for 80 ms with at
most one trailing authorization pass.

One 401 refresh/read retry is allowed under the captured account. A stale capability
gets one reauthorization and fresh channel object. Omitted post access stops retry
and reconciles authorized content; unexpected persistent failures remain reportable.
Expected transport interruptions use bounded jittered recovery, not alert storms.
Cold sockets connect immediately; recovered connections coalesce catch-up for
100–500 ms, not an artificial cold-start delay.

On native background-to-active return, a disconnected client explicitly renews
authorization through the SDK, superseding suspended token work without replacing
channel listeners. Healthy connections are retained. Authorization resets fence
queued/late results and abort token-endpoint reads; token reads have a 15-second
deadline and post-capability authorization a 35-second bound including the provider
exchange/connection update. Neither a nested transport timeout nor its 401 wrapper
alone establishes invalid member credentials. Persistent connection failure remains
reportable; reconnect and foreground reads still reconcile from Postgres.

`domainRealtimeHandler`, `queryInvalidationBatcher`, `reconcileQueries` and
`QueryLifecycle` own targeted invalidation and catch-up. Hints batch for 80 ms;
each query family has an independent in-flight wait and 350 ms minimum refresh
gap, with one coalesced trailing pass. A slow comments/feed refresh cannot hold
challenge-state reads. TanStack retains per-query single-flight behavior and
`cancelRefetch: false` for realtime. Teardown discards pending work and fences old
completions. Unknown events do not refresh everything.

Persisted mobile queries warm only the accepted account. The 1.2-second startup
handoff stays bounded; late disk reads remain usable only within the same account
lifetime. Logout/account changes discard pending restoration and deferred writes,
even when returning to the original account; same-account token renewal preserves
them. Hydration cannot overwrite or invalidate a newer network result.

Native lifecycle suspension is separate from realtime invalidation: background or
explicit offline state pauses reads and cancels only the server-read allowlist.
Unknown network state permits reads; it is not a reachability probe. Available
foreground return performs one account/QueryClient-scoped reconciliation.
The badge definition/category/tier catalogues are included in cancellation.
Their successful Infinity caches are not invalidated on every return; interrupted
initial reads, failed reads and explicitly invalidated catalogues reconcile normally.
Mutations remain immediate with existing retry rules, not an offline command queue.
Announcement claims and notification bootstrap are excluded from read cancellation.
These lifecycle changes remain next-build source; check recorded release state.

### Read ownership

- `dojiContributor` is an optional event/viewer-scoped, memory-only authorized read.
  It resolves an exact approved editorial link after activation, not a title match.
  Existing Doji/profile/privacy hints and foreground/reconnect reconcile it; block,
  friendship and moderation changes clear old credit before rereading. Account
  lifetime fences reject late results. No polling, member write or new channel is
  introduced; attribution failure never delays participation.

- `firstDoji` is keyed by event, viewer and audience, with account-lifetime fencing,
  no persistence and no polling. Existing completion/post/vote/profile hints and
  foreground/reconnect reconcile it. Block/friendship/moderation changes discard
  the old winner before authorized rereads. Matching environment/channel/database
  bindings enable the additive RPC in Development/Staging or Production; mixed
  bindings fail closed. Backend qualification must precede native distribution.
  Badge progress reuses the existing
  account-scoped `userBadgeProgress` family after catalogue discovery.
- `useCommentSubmission` keeps actor-local sends outside cursor pages. Unconfirmed
  intent is memory-only and immutable for explicit retry; row acknowledgement
  retains its native key. Composer generations fence late native text callbacks.
  Closing a sheet does not authorize a new key or automatic replay.
- Post and poll success cancel reads started before commit, mark matching member/event
  results stale and then unlock the feed. Background reconciliation never delays
  direct-to-feed completion or substitutes an empty claim for loading. The bounded
  submission journey distinguishes an unrendered confirmed handoff from a genuinely
  empty later feed after content removal; an empty handoff read offers read-only retry.

- Prepared comment-page v2 reads separate roots (newest first) from replies (oldest
  first), each with bidirectional keyset cursors. Retained-ID refresh returns at
  most 50 authorized rows per call, not a replay of all previously visited pages.
  The prepared model uses memory-only `commentWindow` keys scoped by post,
  viewer, audience and parent. Comment/heart, profile, block/friendship and moderation
  hints plus foreground/reconnect reconcile retained IDs under one shared deadline.
  Privacy failures discard cached rows; transient failures retain authorized data
  with explicit retry. The generic bounded model caps a window at 250 rows. The
  inline consumer instead retains every loaded root page, fetching older
  pages downward only; there is no upward root pagination or offscreen root eviction.
  Root data grows with visited pages while native views remain virtualized. Root
  refresh is limited to three visible pages (60 rows); other loaded pages are marked
  for in-place retained-ID reconciliation when visible, not cursor replay. Closing
  the sheet/account teardown removes its memory-only cache. This is not a constant
  total-memory or physical-device 100K performance guarantee. Replies remain capped
  at 30 rows per expanded root. Offscreen reply observers pause reads, and closure/root removal removes
  their memory-only cache. Confirmed edits/deletes and heart rollback touch matching
  records only. Root projections can include exact authorized `reply_count` for
  collapsed labels; this is not the number of cached replies. Counts use the same
  audience, block, own-report and moderation rules as the rows, with no new event
  or polling channel. Existing comment hints and retained-ID reads reconcile them.
  The UI remains one newest-first list with inline replies, no separate
  reply page or Show latest control. New head reads are accepted only while still
  at the head; reply-tail reads append after the retained cursor. Paging preserves
  visible IDs and native anchors rather than remounting the list. Exact release
  bindings select the v2 reader; the production package is withheld until its
  separately approved database dependencies pass qualification.
- Feed keys use the authorized current daily-event ID and separate Friends/Everyone
  audiences. Returning to an audience revalidates without blanking permitted cache.
  Descending `(created_at, id)` keyset order must survive hydration and final JSON
  aggregation; sorting tied timestamps alone can repeat or skip cursor rows. The
  separately gated `member_feed_cursor_order_v1` overlay preserves that order
  without changing audiences, authorization, payload fields or page limits.
  Photo and text feeds warm adjacent authorized metadata, not its image backlog.
  An observed own post missing from the adjacent cache makes that cache stale before
  warming; reaction/count updates alone do not restart the warm-up effect.
- Mounted engagement reads use `get_post_engagement_snapshot_v2` and exact thread
  reads. Partial pages are not totals; one audience never overwrites another.
  Post detail hydrates that same Everyone snapshot instead of legacy stored post
  counters, replacing its reaction-only read without adding a request. Both reads
  retain cancellation/account-lifetime fences; missing authorization or failed
  aggregates cannot fall back to a fabricated zero or another audience's cache.
  Poll summary/loading failures never impersonate zero votes. Retained same-scope
  results identify failed refreshes; audience changes cannot borrow the previous
  snapshot. Voter-page failures retain loaded rows and expose explicit read retry.
  Ambiguous Doji writes use an eight-second receipt-read observer even when native
  abort is ignored; failed or late receipts remain unknown, never a second write.
- A private notification carrying a post ID also reconciles that mounted post,
  covering event-order races. Counter updates do not emit a second feed-wide hint.
- Optimistic callbacks and delayed reconciliation remain bound to the initiating
  member. Stale account results cannot patch, roll back or refresh another cache.
  `reactionReadConsistency` fences feed/detail/engagement reaction fields against
  pending writes and reads started before the receipt's existing 1.5-second settle
  interval ends. Coalesced reads retain their original start time. Fresh reads still
  reconcile; failed commands restore only their reaction fields, not whole pages.
- Persisted snapshots are account-scoped and bounded: first pages, recent-query and
  byte caps; no mutations, search drafts, secrets or signed URLs.
- Root route guards subscribe to derived authorization decisions, not the entire
  profile/session. Theme consumers observe only the current member's appearance
  fields; stable colors/context avoid app-wide updates on unrelated profile changes.
  Ban, onboarding, profile-read failure, sign-out and appearance transitions still
  reconcile immediately; this does not change authorization or introduce polling.
- Optional profile-disk presentation waits at most 1.2 seconds before authorized
  server reconciliation. At most one native cache read remains outstanding;
  another account/request skips it rather than joining an older lifetime. A late
  native result cannot replace the reconciled profile. Disk failure is not account
  failure, authorization or proof of a missing profile.
- Profile reads also capture the local profile revision. A later setting save or
  optimistic profile update fences older disk/network results and retries. Only
  the owning request clears loading; receipt replay reconciles with a new read
  rather than joining a pre-save request. This is not a server revision protocol.
- Unobserved idle social reads have separate in-memory limits: 80 queries, 120
  total pages and five pages per query. Least-recently-used queries are evicted
  whole, never spliced into invalid cursor sequences. Mounted/disabled observers,
  fetching/paused reads and pending mutation rollback are protected. A cache miss
  reopens at the initial authorized page. Sweeps coalesce after cache events, not
  on a timer; these limits do not bound active-list memory or payload bytes.
- Binary comment/poll-answer hearts preserve newer actor fields against reads
  overlapping a pending/settled command. They reconcile only returned authorized
  rows; removals and non-heart fields still update. Late receipts and targeted
  rollback are fenced by command and account lifetime. Direct SQL reads need no
  gateway cache-settle delay; existing realtime/foreground reconciliation remains.
- Member profile reads include the viewer in their key. Navigation-intent warming
  shares the route's query and starts friendship/privacy reads together, including
  when a fresh profile cache skips its query function.
  Route state resets per viewer/username; action readiness waits for authoritative
  target-specific relationship/privacy data without hiding resolved controls as
  data ages or a background refresh fails. Failed reads disable commands and expose
  retry; they never manufacture a new friendship state. Initial loading reserves
  button space and keeps the overflow trigger mounted through revalidation/failure.
- Protected media signing is bounded and demand-driven. Cache stable references and
  immutable object/variant keys, not bearer URLs. Authorization loss removes content.
  Each caller waits only for its own object/variant needs, with an eight-second
  queue/auth/provider deadline. Six provider operations are shared across batches;
  timed-out uncancellable operations retain their slots and cannot seed the cache
  or launch a late fallback. Original requests coalesce; in-flight keys deduplicate.
  Hidden private cards never expose unsigned references to native loaders. Visible
  media reconciles on native foreground/reconnect without polling; disk and signing
  failures are contained. Decode stalls show local retry feedback after fifteen
  seconds without blocking social controls. Scrolling/count updates do not prefetch
  unopened comment/reaction lists; thumbnails are requested only for dual photos.
  `feedMediaWindow` permits visible rows plus two forward rows to resolve images.
  Videos remain visible-only; image lookahead never mounts an offscreen player.
  Visibility does not discard a mounted row's resolved image. Valid native disk
  sources stay stable after signing; explicit image retry bypasses a failed disk
  entry. Authorization and row identity still clear old content immediately.
- New head-post preparation shares two native slots per mounted feed across realtime
  batches. Every queued row has an eight-second arrival-to-fallback limit; a timeout
  cannot launch more native work while earlier non-cancellable work remains pending.
  Identity/enablement changes and row removal fence queued and late results. Baseline
  and pagination rows render immediately without a page-wide preload.
- Native image preparation shares two execution slots and at most four queued
  requests across preview/post/avatar callers. Its fifteen-second deadline starts
  on arrival, including queue time; expired queued work never starts. Non-cancellable
  work retains its slot until native settlement, and late results cannot begin an
  upload. Existing crop, orientation, dimensions, quality and one-encode proof remain.
- Resumable uploads bound session lookup and file preparation, then stop the local
  attempt after sixty seconds without advancing bytes. The remote upload and resume
  fingerprint are retained; a timeout is not rollback or permission to replay the
  submission. Late lookup/progress/completion cannot restart or confirm that attempt.
- Store-release policy uses bounded authorized reads, not push or polling.
  Verify the installed binary's discovery behavior before claiming immediate enforcement.

## Push and activity history

The outbox is the only notification producer. No direct row-trigger push endpoint,
second scheduler or handset-owned challenge notification path may be introduced.

Phone alerts are limited to Doji activation, friend requests, explicit mentions/direct
replies and review/account actions. Ambient posts, reactions, likes, completions and
badges remain in-app. Shared poll totals are global; social recipients are friend-scoped.
Final moderation removal and quarantine have different notice rules; quarantine is
not a finalized violation.

The prepared `social_phone_alerts_v1` overlays add `comments_on_posts` and
`late_friend_participation` with delivery disabled. Install foundation, delivery,
bindings and defaults in that order before the matching relay/client; enabling
the private gate and hosted sends require separate qualification. The existing
friend fanout handles after-close completions; comment writes append only bounded
database work. A fixed first-event 30-second window and 100-source batch cap bound
each alert. The trailing overlays replace the original discarding cooldown. Existing in-app
events are not delayed. No polling, additional cron, provider or handset timer.
The settings-only capability read participates in the existing read suspension
and foreground/reconnect reconciliation; it is never a startup dependency.
Its `settingsAvailable` flag is independent of the delivery gate so choices can
be saved while sending is paused. Missing category keys default on for existing
and new accounts; explicit false, legacy opt-outs and master push opt-outs remain
authoritative. Malformed category values do not opt in. No profile backfill runs.

The relay prepares each leased batch from current authorized rows, with distinct
actor counts and no comment bodies. It rechecks deleted/moderated/reported content,
blocks, friendships, seen receipts and master/category opt-outs before existing
installation claims. Mentions/direct replies own their one alert, even if edited
later. Original source TTL cannot extend during batching or retries. Prepared
IDs are frozen before claims; a privacy change suppresses the stale batch rather
than sending its old copy. Batch rows expire with existing outbox retention.
Rollback disables delivery and restores captured delivery functions, retaining
receipts and additive preference-key acceptance for installed-client compatibility.

Prepared late-friend trailing delivery keeps new sources during the rate-limit
interval instead of consuming their duplicate fence and dropping them. Overflow
creates another bounded batch. Preparation and enqueue share a stream advisory
lock; a late worker defers an unprepared lease to the existing next-available wake
when the prior batch was prepared less than one minute ago. Deferral is neither a
completed outbox event nor a provider retry. Original source TTL remains fixed.
The optional `observed_through` attention watermark is capped at server time and
merged monotonically; new clients use the notification/visible-group snapshot,
not navigation time. Legacy receipt behavior remains compatible, so the native
update is a qualification dependency rather than an optional UI change.

`comment_trailing_alerts_v1` extends that same queue and preparation lock to
recipient/post comment streams: one-minute spacing delays follow-ups instead of
consuming source fences and dropping them. A full batch retains overflow in another
bounded batch. Seen/dismissal eligibility is rechecked at preparation and claim;
old actors/counts cannot be copied into a new batch. It changes only enqueue and
preparation definitions plus the relay's category admission for deferred comments.
Release that matching relay before SQL; the installed snapshot-aware client needs
no rebuild. Roll back SQL before relay and before the late-friend
dependency; the guarded inverse pauses delivery and retains all source/claim history.

`device_push_endpoints` privately stores installation-bound native APNs/FCM tokens.
Transfer is atomic on account change. At most five recent active installations are
delivered independently. Expo tokens remain compatibility fallback; v3/v2/v1
registration stays compatible with installed clients.
Release-channel metadata admits the explicit `staging` build identity; it is not
the APNs sandbox/production signing environment or permission to send. The narrow
registration overlay preserves all existing channel values and authorization.
See current state for hosted qualification.

- Create Android category channels before permission/token requests. Registration's
  notification-contract version preserves old-client channel compatibility.
- Master push opt-out and per-category preferences are enforced at delivery.
- Native response navigation awaits `useNotificationPresentation`'s inbox dismissal
  barrier even for same-feed links: Android hidden commit, iOS native `onDismiss`.
  The five-second bound reports failure, never forced readiness. Superseded responses
  and changed auth/access cancel navigation; failure does not clear or acknowledge
  the durable response. Navigation settlement still gates attention receipts.
- Claim immutable event/recipient/installation identity before provider I/O.
  Ambiguous handoff is terminal, never permission to resend.
- Doji pushes expire after two minutes or close, whichever comes first; other pushes
  expire after five minutes. Retries cannot refresh those original deadlines.
- Attention receipts suppress already-seen subjects without erasing Activity Center
  history. Doji visibility is compared with activation, not the pre-live countdown.
- Client-side post-comment grouping retains every displayed source key/ID/time.
  Seen receipts cover those IDs; one existing `sync_notification_center_state`
  command dismisses the source map atomically. Source filtering precedes distinct
  actor counting, so refresh/reinstall cannot regroup dismissed comments and new
  sources survive. This changes no phone batching, provider or realtime contract.
- Clear/dismiss actions use durable phase-aware receipts, serialize within the
  mounted account and ignore late results after account change.
  Prepared `notification_group_dismissals_v1` filters source rows before grouping
  friend participation, reactions and comment likes, and filters individual history
  before the outer result limit. Additive RPC overloads accept the displayed source
  watermark, cap it at server time and merge monotonically; old command arities stay
  compatible. Group `historyThrough` prevents a stale aggregate reviving old names
  while a dismissal completes. Clear preserves newer explicit dismissals. Pending
  social phone batches exclude acknowledged sources through the same cutoff; seen
  attention remains separate from deleting history. Existing privacy/permission
  rules and foreground/reconnect reads remain authoritative. Qualify SQL before
  the native update; the retaining inverse disables social delivery and restores
  reads/eligibility but retains receipts and additive command compatibility. Reverting
  those reads also requires the prior native reader to avoid hiding unqualified
  aggregates; it does not undo acknowledgement history.
- APNs provider JWT rotation is shared under a database lease, not per isolate.
  FCM validates its configuration before dispatch. Preserve exact Play deployment
  certificate restrictions; upload keys are not installed-app signing certificates.
- Provider acceptance, delivery telemetry and actual phone display are distinct.
  App correctness always comes from authorized reads.

Native registration is foreground/account-bound and serialized with unregistration.
Staging registration is separately default-off and cannot acquire provider tokens
before its delivery setup is approved. APNs sandbox/production describes signing,
not the database environment; staging internal distribution requires its explicit
signing value and isolated provider credentials. Production registration is unchanged.
The Staging relay packager can install an additional default-off provider grant:
exact Staging project, bundle/team/service identity and approved device-token hashes,
bounded body/TTL and redirect rejection. It leaves handler claims, grouping and
outcome rules unchanged; other handlers and Expo fallback receive no provider grant.
This is a qualification boundary, not evidence that Doji launch pushes or physical
delivery are enabled. Binary registration, hosted egress and SQL delivery gates are
independent; see current state before release.
Preserve the existing four-attempt bounded policy, six-hour confirmed receipt,
rotation/release/identity changes and lifecycle cancellation. Interrupted or cached
registration is not newly confirmed recovery. Recovery logging is privacy-filtered,
session-bound, capped and best effort, not proof of notification delivery.

## Employee and business boundaries

Redesigned moderation shares the session-scoped `work` and `safety` query families.
Submitted-Doji assignment state is projected into the bounded employee queue read;
existing work hints invalidate that page, with no per-row detail requests. Assignment
does not alter the submission's pending/accepted/rejected decision or cursor order.
Information requests/replies, ownership, related cases and decision recovery use
existing ID-only workflow hints and foreground/reconnect reconciliation, not new
polling. Retain loaded content on transient refresh failures while blocking actions;
permission denial removes it. Toggling history must not remount retained photos.
The Staging private recovery journal is read on record mount and invalidation;
it never executes on mount, foreground or events. Explicit retry reauthorizes and
commits the original command and journal receipt atomically. No member Auth changes,
new events, browser persistence or idle-session renewal are introduced.

The React portals use same-origin proxies and independent WorkOS server runtimes,
opaque host cookies, explicit operation allowlists and private session SQL.
The former shared-member Supabase portal login is not the current sign-in design.
A WorkOS identity alone is not a role grant.

Each QueryClient belongs to a realm, identity and session epoch. Lock/logout/access
loss closes sockets, discards private data and fences late reads. Foreground,
online and reconnect recheck authority before bounded visible reads.
Commands preserve exact uncertain intent for deliberate retry. Role changes
reauthorize before installing new workspace permissions.

The Staging employee-access gate adds identifier-only `employee.access.changed`
hints on `staff:access:{employeeId}` and `employee.directory.changed` on
`staff:access:directory`. Only that employee may subscribe to the personal channel;
only access managers receive directory hints. The existing socket and outbox relay
are reused, including reconnect/foreground reconciliation; no polling is added.
Hints reauthorize first, then invalidate the session's `team` reads. Changed
capabilities clear protected caches and replace the session epoch. Signing rechecks
authority after I/O. Issued tokens remain TTL-bounded, not instantly revoked, and
never carry permissions or employee details. Membership changes emit directory
hints only and cannot alter employee roles. Private HR saves reuse this directory
hint and `team` invalidation for bounded onboarding, employee and reporting-line
reads. Payloads contain no HR details. Foreground/reconnect follows the same
authority check; stale edit revisions block replacement instead of overwriting
another editor. No HR polling, new channel or provider integration is added.

The separately gated professional directory uses `employee.people.changed` on
`staff:access:people`. Work-record, work-email and active-directory identity changes
emit identifier-only hints; private onboarding/group edits do not. Exact server
signing admits this channel without granting `staff:access:directory`. The existing
socket reauthorizes and invalidates `team`, with the same foreground/reconnect
fallback and session cache fences. No new socket or polling is introduced.

Employee workflow hints contain kind/ID or queue-only invalidation, not case
content. Exact channel signing requires fresh area permission. Operations-only
users do not implicitly acquire moderation topics. Existing issued tokens are
short-lived but not instantly revoked; every data read reauthorizes.

Admin health uses authorized bounded reads. Sentry successful-observation time is
fixed at load completion; cache hits cannot make old data fresh. The provider read
has a ten-second headers/body deadline, no automatic retry, and safe failure/phase,
attempt-time and elapsed-time diagnostics. Failed attempts have no observation time.
Successes cache for 60 seconds; failures back off for ten seconds (60 for access
denials/rate limits). Manual refresh, expired-tab selection and foreground/reconnect
reconcile authorized reads; expiry itself never polls.
The React health listener admits only the exact server-granted operations channel,
filters source/revision hints and coalesces invalidations on the existing socket.
The channel must be attached as well as the socket connected to report connected
health updates. Channel reattachment also reconciles authorized reads, including
after lost continuity. Manual refresh is a fallback, not the normal update path.
New observations from the existing one-minute server check drive updates while
Operations is open; Sentry reads retain their shared 60-second cache. This is
automatic observation-based monitoring, not an instantaneous measurement of every
request. A stopped collector must age out, never appear fresh because its socket
is connected. The one-minute staging collector remains enabled; its health-event
producer/signing gates were disabled November 3 in favor of the cache below.
Production health-event enablement remains gated.
Workflow hints are not a whole-platform health feed. Local impersonation's
`admin_development_health_events_v1` route uses existing developer/persona checks,
not MFA substitution. Its server-only `ADMIN_DEVELOPMENT_HEALTH_EVENTS_ENABLED`
gate defaults off for both revision reads and channel signing and is disabled in
staging. Check current release status for hosted acceptance.

Business protected reads use the existing application controller, atomic versioned
commands and session-scoped queries. Dirty forms survive reconciliation while
stale revisions block commands. Business private realtime remains gated; use
foreground/online reconciliation without inventing polling.

Business reset fencing commits before provider mutation and survives unknown
outcomes. Signed provider success reconciles only the exact mapped reset.
Business emails have durable one-use authorization, recipient binding and budgets;
sending/capture/wakeup gates are independent. Never automatically resend an
uncertain email or restore an unfenced legacy login during rollback.

## Monitoring and validation

Operational-health reads have one 20-second deadline per attempt covering headers
and body, with one retry. Diagnostics distinguish headers/body/parse failures and
Durable Object alarm-repair failures; they retain only status, elapsed time and a
validated provider request ID, never response bodies or credentials.
Monitor-owned repair/relay waits have five-second deadlines so one stalled
dependency cannot hold subsequent checks; the repair commands remain idempotent.

Health notification attempts are persisted before provider I/O. Keep separate
Sentry/email outcomes: accepted, rejected, disabled, suppressed or unconfirmed.
Duplicate suppression and a fulfilled transport promise are not acceptance;
acceptance is not inbox delivery. A restart must not replay an uncertain attempt.
Legacy `alerted` storage fields remain admission fences for safe downgrade;
only the typed receipts describe provider outcomes.
The monitor retains only its latest issue/check receipts, not an incident history.
See current state for qualification and deployment status.

The separately gated history preparation records fixed Worker state observations
through a two-second, no-retry sidecar after the existing check. SQL serializes each
monitor and rejects older/conflicting observations; a changed incident family is
superseded, not declared recovered. History survives disable/rollback. Its protected
employee read requires Operations/MFA and reauthorizes after I/O; it does not repair
anything or renew timestamps. No UI or independent watchdog is enabled by the SQL.
The prepared incident view uses that same health-detail read and existing summary
reconciliation, not a new query timer or channel. Source observations expire
locally even if no further response arrives. The localhost equivalent retains
developer/persona permission and revocation checks; it does not weaken hosted MFA.
The independent one-shot probe reads only source/receipt timestamps and state with
a separate read-only key. A successful HTTP read cannot make a stale monitor healthy.
Running that probe beside the Worker is not independent uptime monitoring; an
approved separate failure domain, missing-probe detection and alert delivery still
need qualification. Neither provider acceptance nor probe health proves phone delivery.

The separately gated staging Sentry-history importer reads actual external check
results from the existing collector, not from browser activity or the heartbeat GET.
Two fixed GETs (monitor binding, then checks) and at most five ordered watchdog RPC writes share a two-second
deadline, with no retries. Original check IDs/timestamps fence replay and expiry;
provider errors, empty/stale results and schema drift cannot renew health. The
read-only heartbeat credential never gains write authority. The importer is not
an independent runner: Sentry owns external checks/alerts, while loss of the Doji
collector also stops imports and must age the portal evidence out. No new job,
member workflow or alert-routing change is implied; production remains gated.

Optional mobile workflow reporting is foreground-triggered, not polling. It detaches
counts through the legacy path described below. Explicitly opted-in Staging Dev
instead retains a bounded immutable diagnostic batch until a 204 acknowledgement.
Pending-only wakes use backoff, a two-second deadline and session fences; successful
submissions do not wait for reporting. Submission observations may advance the
normal count interval, with at most one newly accepted batch per minute. Private
duplicate receipts protect identical retries. Authorized failure/recovery history
uses the existing visible health reconciliation, not a new portal timer. The
approved Staging-only outbox persists at most 32 KiB for 24 hours, restores the
same uncertain request key/body, and clears on acknowledgement or account change.
Only diagnostic fields and a local account fingerprint are persisted. Expiry
cleanup runs while active or on startup/wake after OS suspension. No member
command is stored or replayed. Neither missing reports nor stage recovery proves
authoritative completion. Production remains on the legacy
path, which detaches
bounded device counts at most once per fifteen minutes and has a two-second
best-effort deadline, no durable queue and no retry after an uncertain acknowledgement.
Account/session changes fence unsent batches; a request already sent may still commit
under its original verified actor. Member commands never wait for telemetry. Ingestion
requires an exact environment/project and verified non-anonymous member bearer.
Private SQL accepts fixed categories only and atomically fences duplicate/rate-limited
batches. Receipt-hour slots describe when reports arrived, not reconstructed action
times. Counts can be missing, capped or client-forged and must never grant rewards,
establish a success rate, or substitute for authoritative receipts. The independent
reporting package and SQL/binary gates default off; retention rollback preserves data.
The separately gated employee read uses Operations permission and MFA; local parity
uses the revocable staging persona route. At most 1,440 private hourly count rows
are projected into 60 fixed category/platform/outcome totals. Health detail reuses
existing reconciliation; receipt times remain distinct from read-check time.
Disabled, unavailable, empty and outdated reads never establish healthy member flows.
Staging account/profile observations use the same admission, storage and health
reconciliation path, with no new event channel or polling. A pre-login memory
buffer holds at most 24 fixed-field events for 15 minutes; authentication flushes
it without resetting event ordering. Account/operation changes fence late results.
Token HTTP success is not confirmation: the existing SDK TOKEN_REFRESHED event
confirms renewal. Uncertain profile writes remain unconfirmed until the existing
explicit retry receives the atomic command receipt. Account history is separate
from submission journeys; retaining rollback preserves that separation.

The cached-health replacement uses the existing server check, not a new
job. `EMPLOYEE_HEALTH_SNAPSHOT_ENABLED` defaults off and requires the exact
`EMPLOYEE_HEALTH_SNAPSHOT_ENVIRONMENT`/Supabase project pair plus an independently
enabled private SQL setting. Its two-second best-effort sidecar stores a single
allowlisted delivery observation and bounded workflow projection. Older/duplicate
observations cannot replace newer ones; failed workflow collection replaces that
source with unavailable. Reads preserve source times and expire after three minutes.
SQL reads require an MFA-verified operations employee; no member/business grants.
Snapshot and health-event collector modes are mutually exclusive. Before any
cutover, disable the old SQL health-event producer and runtime signing gates too.
The employee HTTP/developer bridges serve fixed cached summary/detail reads,
reauthorizing before and after reads. Hosted access retains MFA; local access uses
the existing staging-only developer/persona grant, never fabricated MFA. The public
and server `healthSnapshotEnabled` gates default off, as does the development
`ADMIN_DEVELOPMENT_HEALTH_SNAPSHOT_ENABLED` binding. Collection and hosted reads
are enabled in staging and production; local reads remain staging-only. Hosted
acceptance is tracked in current state. When enabled, portal-wide
status reads once per visible/online minute and reconciles on return, without
renewing idle sessions. Source age—not successful HTTP—determines freshness.
Only mounted Operations queries reconcile after a successful summary read; hidden/
offline pages pause. Delivery/workflow detail never falls back to aggregate scans.
Sentry detail uses the existing bounded per-runtime cache; summary reads never
call it. Its 60-second cache is not shared persistent storage or a background
Sentry collector. Automatic detail/history reads cannot renew idle sessions either.
No member polling or independent uptime claim is introduced. Hosted qualification
must verify request/provider volume before enabling the gates.

Monitoring and portal display are different contracts. Missing/stale/failed reads
are unavailable, not healthy or zero. No traffic is not measured zero latency.
The Staging-only server/sign-in extension runs one fixed Supabase log aggregate
before the existing cache capture, outside the collector's member-recovery response.
Its five-second read and 1.5-second write deadlines never replay writes. The
five-minute window ends one minute before capture for ingestion; source time is
preserved and expires after three minutes. One private observation and five latest
lane states bound storage. Only later same-lane success in a window without
failures/unknown outcomes confirms recovery; empty, rejected-only or unavailable
reads do not. Gateway/auth lanes exclude Worker cache hits and client-side failures.
The new payload reuses mounted health-query reconciliation after the existing
visible/online summary read; no additional portal poll, event channel or member
subscription is added. Existing employee authorization still gates the cache.
Staging gateway health adds two fixed Cloudflare aggregate reads to this same
background collector, sharing a five-second deadline with no retry. Queries cover
five minutes ending one minute before capture, at most 32 groups and 16 KiB each;
the service-only write has a 1.5-second deadline. One private observation and three
latest lane states bound storage. Gateway/reads overlap; collector recovery only
confirms collection, never an app recovery. Source age expires after three minutes.
The existing visible/online summary reconciliation carries updates to mounted
portal details; its source-time expiry uses no extra network request or subscription.
Request investigation adds four fixed aggregate queries in parallel, sharing five
seconds, 64 KiB per response and 32 groups per query. Success/failure queries stay
separate because grouping on absent failure fields drops successful log records.
One service-only write updates a private latest observation and bounded latest
episode per allowlisted operation/issue. Empty, unknown, rejected-only or missing
observations never establish operation recovery. This shares the existing summary
reconciliation and authorized cache; no member read, write, timer or event changes.
The Staging-only `platform_progress_v1` snapshot insert hook adds latest/next
exact-occurrence readiness and oldest-first cleanup samples (100 rows per queue,
plus one overflow sentinel). Private indexed reads run inside the existing capture
deadline; failures isolate each source. It adds no job, browser polling or socket
payload. Existing summary/detail reconciliation carries the readings; local expiry
uses each source timestamp. Evidence holds, active claims and retries are distinct
from pending work, not deletion authorization. The retaining inverse detaches the
hook; old observations expire normally. Production enablement remains separate.
The Staging `platform_cleanup_holds_v1` correction includes the existing indexed
report-evidence hold lookup alongside moderation holds, counting their union once.
Held objects are excluded from claim-expiry suggestions. It changes only private
monitoring definitions, not evidence admission, cleanup commands or retention.
The Staging-only `platform_incidents_v1` hook runs after progress enrichment in
the same serialized capture. Five independent signals retain open/recovered or
superseded history; reads return open plus recent incidents (25 maximum). Three
consecutive observations admit readiness/read failures; explicit cleanup failure
receipts admit immediately. Unknown readings and deferred runs never recover an
incident. Bounded claim/retry lookups expose eligibility, not a promised run time.
No new polling, events, alerts, deletion rules or member commands are introduced.
Sentry's bounded unresolved production issue groups are not per-Doji attribution,
crash-free sessions or feature success rates.

The optional exact-occurrence readiness probe is read-only and service-only.

Staging's private `platform_completion_health_v1` hook adds a latest-occurrence,
100-completion sample to the same health snapshot. It compares existing completion
Sparks receipts with at most two ledger rows per exact reference; no member writes,
reward recalculation, event or new timer. Contract drift, unsupported policy and
failed/stale reads are unverified. Recovery requires an uncapped, fully checked
sample of the same occurrence; a different occurrence is not recovery evidence.
Employee/Dev detail reads retain their existing authorization and reconciliation.
This does not cover speed-band eligibility, bonuses, XP or failed attempts.
The Staging investigation extension adds fixed-field evidence from the same
bounded scan, not a second member query per browser request. The existing capture
retains first/last failure and recovery evidence per occurrence/completion/issue;
recurrence opens a new history entry. Reads expose up to 25 unresolved/recent
incidents and explicitly mark truncation. Changed occurrences, stale/replayed reads,
missing records and capped/unverified samples never establish recovery. No new
channel, timer or member write; rollback restores the captured reader and preserves
history. Employee Operations/MFA and local persona authorization remain unchanged.

Scheduling-time poll cards are not required: activation creates them atomically.
Only a live poll requires an available shared card. Option inspection is capped;
oversized sets stay unqualified. Inspection never restores moderated content,
activates/closes a Doji or proves alarm delivery. Its bounded Staging cache integration
is enabled as described above; production integration remains gated.

Submission diagnostics reuse the existing 24-step, session-scoped mobile timeline.
An in-memory journey distinguishes local validation, upload, command, receipt lookup and feed display;
it expires after fifteen minutes and never emits account IDs, answers or media paths.
Only a confirmed command/receipt permits “Your answer was submitted” after a feed
failure. An optimistic cache update is not confirmation. This is incident context,
not a complete success-rate collector; events already captured cannot gain later steps.
Post and poll-answer content rejections use the same typed validation contract as
comments, retaining user feedback without unexpected-error incidents. Read failure
attempts retain wall duration and lifecycle/network deltas independently, so a
foreground retry cannot erase evidence that the first attempt crossed background.
The existing bounded event budget, privacy allowlist and account fences still apply.
The pinned Android Expo transport preserves body errors through buffered and late
stream readers using a hash-guarded native backport. Partial bytes are discarded
on failure, not cached as success. Caller cancellation and existing deadlines
remain authoritative; this adds neither retries nor a global client replacement.
The Expo client keeps connection generations for the binary's exact database and
gateway origins, preserving existing provider listeners. Eligible HTTPS GET/HEAD
reads and database token POSTs can mark a generation failed only after an acquired
HTTP/2 call is canceled and fails. The next explicit request selects a new pool;
idle sockets in the old pool are evicted while active commands/uploads drain.
Late failure from an old generation cannot retire the replacement. No command is
replayed, credentials are not reset, and healthy pooling/provider timeouts remain.
The iOS helper likewise retires an affected URLSession before response headers,
preserving provider configuration and other active tasks. It cannot distinguish
timeout from navigation cancellation. Source preparation for production requires
separate native build/distribution qualification; it changes no installed binary.

Portal delivery labels use the existing health model: watch at p95 >=1 second or
any sample >5 seconds; degraded p95 >5 seconds requires >=20 samples; any sample
>30 seconds is critical. Evidence expires after three minutes. Label timers make
no network requests. Recent missed targets remain visible after recovery.

Presentation translates publication percentiles into “95% of measured updates
were published within … seconds,” preserving sample counts, thresholds and unknowns.
That duration is not phone delivery time. Coverage gaps remain explicit.

Maintenance recovery preserves bounded retention batches and Storage API
deletion, never direct removal of Storage metadata. Full pages continue; deferred
work recovers after one hour. Two bounded, ID-only queue-presence reads prevent
leased media/account work from masquerading as an empty queue. Failure is unknown,
not drained; existing claims, active references and evidence holds still control
deletion eligibility. Once started, the maintenance object retains a daily safety
wake after draining, independent of challenge close. Deployment must verify its
initial wake, staging storage deletion/recovery, shared-service capacity and rollback.
Release the delay-aware Worker before the maintenance Edge update; an older Worker
would ignore its backoff and retry deferred work every second. Roll back Edge first,
then Worker. No database schema or retention-period rollback is involved in this batch.
This does not introduce automatic pruning of database scheduler logs or change
existing retention periods. See current state for release status.

The separate `workflow_health_v1` overlay observes only authorized
pre-live/activation/close and maintenance **attempts**, not unique member actions.
Its Edge sidecar is best effort, runs after the handler outcome, has a two-second
deadline and no retry. A failed attempt does not prove the database rolled back.
Missing observations (including terminated isolates) remain a coverage gap.
Five fixed workflow names and three outcomes use 24 hourly slots (360 rows maximum),
plus the last success/failure/deferred receipt per workflow. This gives a current
hour plus 23-hour trend, not an indefinite per-request archive. Receipts contain
allowlisted phases and confirmed cleanup counts; no identities, answers, media,
credentials, raw errors or request payloads. Historical Doji summaries stay intact.
The `employee_workflow_health_v1` bridge exposes this bounded snapshot only
after verified employee identity/MFA and `operations.read`. The portal's
`workflowHealthEnabled` flag defaults off; enabled reads share a 30-second cache
and five-second database deadline after authorization. Cache hits do not refresh
observation timestamps. Backend & cleanup uses the existing session-scoped health
query and foreground/reconnect/manual reconciliation, not polling. Invalid, missing
or three-minute-old observations remain unavailable. The bridge does not grant
browser access or enable retention. Staging also uses the separate
`admin_development_health_v1` private route and `admin-development-health.mts`
aggregator: existing developer/persona authorization before reads and again before
return, exact staging Sentry scope, no fabricated MFA. Hosted and local health
reads are enabled in staging; the separately released production employee bridge
is also enabled. Local impersonation remains staging-only. See current state for
exact deployed versions and rollback.

Both `WORKFLOW_HEALTH_ENABLED` and the private database observation gate default off.
The Edge requires explicit `DOJI_ENVIRONMENT` and the matching Supabase project.
Scheduler pruning additionally requires `SCHEDULER_LOG_RETENTION_ENABLED` and its
independent database gate. It scans at most 500 indexed run IDs per maintenance
turn, with a persisted cursor, and removes only completed `succeeded` runs older
than 30 days or `failed` runs older than 90 days. Unknown status or missing end time
is never eligible. Database-owner-managed `scheduler_holds` supports global, job
and run holds; a table lock serializes holds against deletion. Before activation,
inventory/export any evidence needed from old scheduler logs and establish holds.
Neither enabling monitoring nor releasing UI authorizes deletion. Confirm managed
pg_cron permissions, staging recovery, execution cost and cursor completion before
production. Rollback restores the prior Edge package and disables both database
gates, retaining measurements/holds/receipts; it cannot restore already-deleted logs.
No member RPC, reward, timing, auth, push or storage retention rule is changed by
this overlay. No new vendor or recurring scheduler job is introduced.

The server monitor runs once per minute with bounded failure recovery and hourly
deduplicated incident families. It may wake overdue outbox work; it is not a
challenge timer. Event-health summaries settle after close and finalize thirty
minutes later. Browser health reads cannot write those summaries or repair alarms.
Safety/media due-work recovery is separate from challenge scheduling.

Tests must cover atomic replay, permission denials, account/realm isolation,
concurrent leases, event targeting, foreground/reconnect, uncertain delivery,
bounded reads and data-retaining rollback. Preserve all independent coverage
budgets. Local models/mocks do not replace physical iOS/Android, real provider
delivery or authenticated hosted acceptance.

Use [testing and releases](TESTING_AND_RELEASES.md), scoped AGENTS files and
[service catalog](SERVICE_CATALOG.md). Never run historical release scripts or
bulk-apply database overlays as a cleanup check.
