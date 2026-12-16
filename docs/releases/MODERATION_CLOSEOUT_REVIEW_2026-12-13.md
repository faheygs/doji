# Moderation closeout review — December 13, 2026

Scope: maintained `portal-development` source and read-only Chrome inspection of
Dev against Staging. No workflow write, backend installation, hosted deployment,
notification, build or production change in this review. Earlier acceptance is
linked evidence, not a claim that every action was rerun today.

## Qualified foundation

- Reports: real Staging records, preserved complaint/content, assignment,
  information requests/replies, decisions and contextual history. See
  [intake acceptance](PORTAL_REPORT_INTAKE_STAGING_2026-12-05.md).
- Removal requests: reassignment, owner-preserving urgent escalation, receipt
  replies, close/reopen and verified text/photo completion. SAFE-0074 completed
  with member media denied and original reviewer bytes retained. See
  [removal acceptance](REMOVAL_WORKFLOW_STAGING_2026-12-13.md).
- Submitted Dojis: actual submitter/prompt, named activity, final owner-bound
  Accept/Reject, retained all-status queue and no direct scheduling. See
  [terminal-decision acceptance](MODERATION_WORKFLOWS_DEV_2026-12-05.md).
- The approved rollback of automated moderation remains in force. Historical
  records stay readable; this closeout does not revive AI, automatic flagging,
  spam/admission experiments or the word-filter removal.

## Ordered remaining work

| Priority | Confirmed gap | Completion criterion / boundary |
| --- | --- | --- |
| 1 | Dev discovery implemented December 14; hosted presentation remains separate. Reports now exposes Reports/Appeals and Open/Completed, authorized Standard/Restricted and Owner filters. | Existing safety read filters before pagination. Retain one domain/history experience; qualify hosted adapter and roles separately. |
| 2 | Dev appeal layout and live independent-reviewer uphold/reverse passed December 14. | Persistent review/evidence, original rationale, appellant statement, distinct outcome reasons and attribution share the report layout. APL-0075/0076 qualified new decisions without refresh; controlled failure/retry and hosted parity remain open. Appeal assignment history uses its own paginated v2 read, never inferred report history. |
| 3 | Closed in persona Dev/Staging December 14; hosted adapter remains separate. | Queue v2 supplies meaningful titles, owner, priority, six native sortable columns, one native column filter and Information needed before pagination. Browser sort/filter, 5-row next page and record/Back retention passed. |
| 4 | Closed in persona Dev/Staging December 14; hosted adapter remains separate. | Overview v2 supplies authorized full counts plus a bounded urgent report/removal projection, with explicit coverage and no polling or per-card fanout. |
| 5 | Assignment v2 enabled in Staging; submitted-Doji and appeal handoffs passed live. | Eligible-owner reassignment requires reason/history, stale/retry checks and no unassignment. APL-0075 handed from Gavin to Kedd with actor/time/reason and action eligibility updated without refresh. Offline tests also qualify terminal decisions, concurrency, permissions and retaining rollback. |
| 6 | Current redesign enters through `DevelopmentWorkspace`; the hosted authenticated entry still loads `ConnectedWorkspace`. Some new reads are Dev aliases. | Extract reusable presentation/data adapters without importing impersonation or mock code into hosted artifacts. Qualify actual employee login/MFA, restricted and ordinary roles, expired/revoked sessions and logout/reconnect using Staging. Deployment remains independently gated. |
| 7 | Individual tests pass, but full exact-head closeout is not recorded for the combined dirty checkout. | Isolate moderation from unrelated mobile/other portal/retired experiment changes; run relevant root/web/database/browser/coverage gates and protected PR checks. Exercise live controlled failure/retry, competing reviewers, permission revocation, fresh intake and all supported submission formats. Include remaining maintenance HTTP/wakeup coverage. |

MUI documents server pagination together with server sorting/filtering when the
grid does not hold the entire dataset. Keep the existing authorized TanStack Query
cache and documented controlled props; this does not require a new data-fetching
framework. References: [pagination](https://mui.com/x/react-data-grid/pagination/),
[server data](https://mui.com/x/react-data-grid/server-side-data/).

## Fresh checks

- Chrome: Reports showed only All open/Assigned to me/Unassigned/Information needed;
  no completed filter. Removal requests showed standard/restricted and Open/Completed.
  My work retained completed records and an appeal link. Opening APL-0032 confirmed
  the previous appeal layout. DJ-0045 retained Rejected with no new decision action.
  Overview explicitly disclosed oldest-25 coverage. Live updates were connected.
- 106 focused tests across 15 report, conversation, removal, submitted-Doji,
  table-state, destination and source-boundary suites passed.
- Web TypeScript and public-site type generation/typecheck passed.
- These checks are not full CI, new live write acceptance, hosted parity or release
  approval. No synthetic records were changed during this review.

Continue hosted adaptation and remaining live workflow qualification. Do not start
another redesign or include HR/business/admin completion in this closeout.

## December 14 Dev closeout increment

- Existing Staging reads verified in Chrome: 12 completed standard reports and
  five completed standard appeals at observation time; open standard appeals
  returned an explicit empty state. No records were created or decided.
- APL-0029 showed retained photo bytes after account deletion. Activity expansion
  left the photo visible; Back retained Completed/Appeals. Account-deletion closure
  is now distinguished from reviewer uphold/reversal, with no invented actor/time.
- APL-0019 showed the original removal rationale and distinct overturn reason with
  reviewer/time attribution. That older fixture has no photo preview; the UI says
  so rather than manufacturing evidence.
- New appeal decisions use MUI Menu/Dialog, require rationale and authorized owner,
  retain explicit identical retry, and gate stale drafts/independent-review override.
  Assignment cannot inherit the report owner or offer release. Background read
  failure retains the loaded evidence and disables actions until reverified.
- Appeal uncertain commands retain their exact payload/key in session-object-scoped
  memory across record navigation, never browser storage or a new login epoch.
  Returning offers only explicit identical retry; receipt/definitive rejection
  clears that intent. Browser reload/new-session receipt recovery and live
  failure/retry qualification remain open; this does not claim durable recovery.
- No backend installation, hosted deployment, notification, native build or
  production change in this increment. Existing manual moderation contracts and
  the automated-moderation rollback remain intact.
- Final local validation: 588 web tests across 106 files passed with two workers;
  root and web typechecks/lint, source-size and hygiene checks passed. The initial
  unrestricted parallel web run hit test timeouts; reduced concurrency passed
  without relaxing timeouts or assertions. Full coverage, database acceptance,
  artifact builds and exact-head protected CI remain outstanding.

## December 14 Staging backend qualification

Owner separately approved the queue/overview and assignment changes after isolated
permission, performance, retry and rollback tests. Scope is Dev against
`ohrcupagdoilkwhecict`; production was not accessed or changed.

- Installed queue/overview v2 and assignment v2 with their exact local Dev routes.
  Each installation first ran in a rolled-back Staging transaction, then committed.
  Both singleton gates are enabled. Direct member/anonymous/service-role command
  execution is denied. The legacy employee ownership definition was preserved with
  baseline MD5 `4982e996693011a8d01abcc136bbcfae` and installed-hash rollback guard.
- The network-disabled disposable database suite verifies scopes, restricted denial,
  keyset ties, every supported sort, filters, limits, stale versions, eligible active
  identities, revocation, identical/competing retries, no unassignment, terminal
  submissions, history and retaining rollback. Existing member function definitions,
  owners and ACLs remain fingerprint-identical. With 10,000 synthetic reports, the
  overview took 38 ms and a filtered queue 47 ms locally (1,500 ms acceptance bound).
  This is not a hosted latency/load equivalence claim.
- Chrome overview matched read-only Staging counts at observation: 6 open standard
  reports, 2 removal requests and 9 pending Dojis. Urgent unassigned records include
  removal deadlines; only five are projected while the count remains complete.
- Native MUI header ascending/descending sorting and Record ID contains filtering
  returned the correct live report. Pagination offered 5/10/20; page two showed
  6–6 of 6, and opening/back retained page two and size five.
- On synthetic DJ-0047 (`99450000-0000-4000-8000-000000000005`), an empty owner
  produced field validation. Assign to me populated without saving; Assign changed
  Pending review to In progress and exposed decisions. Reassignment to Kedd required
  a reason and disabled Gavin's decision action. Returning to Gavin required another
  reason. Owner, actions and all three history entries updated without refresh.
  The record remains pending/In progress with Gavin, not accepted/rejected/scheduled.
  Both handoff reasons, actors and times were verified in the UI and stored history.
- Completed APL-0032 loaded its actual assignment actor/time through the new history
  read. Expanding Activity retained the preserved photo, distinct original/appeal
  reasons and completed state with no new action controls. This is read acceptance,
  not a new appeal decision or reassignment test.
- No notification, member-content action, build, hosted deployment or moderation
  experiment was enabled. Existing historical System flagged records remain readable;
  their presence does not mean automatic flagging was re-enabled.
- Validation: 611 web tests across 112 files passed with two workers, plus the
  focused database suite and root/web typechecks, lint, size and hygiene gates.
  An initial full web run caught one destination test still expecting the retired
  queue transport; its fixture/assertions now require the new scoped read and the
  full rerun passed. Late UI refinements have separate focused rechecks. Full CI
  coverage/artifact and exact-head protected checks are not claimed here.

Remaining: live controlled failure/retry acceptance;
hosted adapters and actual login/MFA/role/session parity; isolated protected PR and
all exact-head coverage/artifact gates. The transport-module duplicate-root warning
observed during this backend work was subsequently addressed in the refresh/retry
qualification below.

## December 14 live appeal acceptance

Dev remained connected to Staging. Two existing synthetic, active test decisions
had no appeals, no active device endpoints and no legacy push tokens. The delivery
secret-presence check was negative. Appeals used the existing authenticated member
RPC with fixed identical-retry keys; no direct appeal insert, new grant, contract
installation, email, production access or hosted deployment was performed.

- APL-0075 (`3eb3b879-9f89-4aab-b7a0-95b2ea1750ee`) appeals RPT-0073's harmless
  Doji-mark photo. Empty Assign sent no write; Assign to me populated without saving.
  Assign saved at 16:26:40 Mountain, then reason-required reassignment to Kedd at
  16:27:02 disabled Gavin's decisions. Owner, status and attributed history updated
  without refresh; the retained photo remained visible.
- Kedd, independent of Gavin's original decision, upheld APL-0075 at 16:28:10.
  Required rationale gated confirmation. The distinct appeal reason and actor/time
  appeared without refresh, completed actions disappeared and the photo remained
  visible. Readback confirmed the appeal upheld and the decision/warning active.
- APL-0076 (`ec2f6ee7-880b-44cd-b501-e05caa835483`) appeals RPT-0069's harmless
  notebook description. Kedd assigned it at 16:28:36 and reversed it at 16:29:12.
  Readback confirmed appeal, original decision and warning reversed. The deleted
  original post was not recreated. Complaint, content and distinct original/appeal
  rationale, actor and time remained available; no further decision was offered.
- Both are synthetic workflow decisions, not real findings of prohibited content.
  Gavin's persona was restored and the completed photo appeal left open in Dev.
  Browser acceptance used the existing localhost persona mechanism, not hosted
  WorkOS login/MFA. It does not establish hosted parity or durable retry recovery.
- Follow-up UI corrections distinguish empty assignment from reassignment, keep
  Accept/Reject disabled until the required 8–1,000-character response is valid,
  and preserve that response with an explicit error if the pre-decision read fails.
  The focused assignment, moderation-action and appeal suites passed: 24 tests.
  Chrome also verified empty/short responses disable Accept and a valid response
  enables it; Cancel left DJ-0047 undecided. No decision was sent for that check.
- Final local web run passed 612 tests across 112 files. A subsequently added
  identical-retry/changed-owner regression passed with all 12 tests in the focused
  moderation-action suite; it verifies the retry sends no new payload or preflight
  read. Root/web typechecks and lint, source-size and hygiene gates passed. These
  local results do not replace exact-head protected CI, coverage or hosted tests.

## December 14 refresh and retry qualification

- Root startup is now outside React Fast Refresh. Component-only boundaries retain
  the existing controller; startup imports transport directly so a transport edit
  replaces the document rather than retaining old dispatch closures. The installed
  Vite React transform regression verifies both boundaries without external calls.
- Chrome retained an unsaved DJ-0047 decision response during a component edit.
  A transport edit reloaded the document, restored Gavin and the same record with
  connected live updates, and produced no duplicate-root warning. Cancel left the
  submitted Doji undecided. No workflow write was sent for these checks.
- Opening then cancelling the persona picker no longer unmounts the workspace.
  StrictMode tests preserve unsaved work on successful and failed directory reads;
  a failed read disables confirmation instead of allowing stale selection.
- Submitted-Doji commands retain an immutable payload/key across record navigation
  within the current session, with explicit identical retry only. Tests cover lost
  acknowledgement, late response after navigation, definitive rejection, changed
  session, and confirmed writes followed by failed cache refresh. A read-refresh
  failure cannot turn a confirmed receipt into an uncertain command.
- These are local source, browser refresh and isolated failure tests. Live Staging
  controlled failure/retry, durable reload recovery, hosted identity/role parity,
  isolated PR assembly and exact-head CI remain open. No backend installation,
  hosted deployment, notification, build or production change occurred.
- Final validation passed 623 web tests across 115 files, root and web typechecks
  and lint, source-size and repository hygiene gates. The final browser recheck
  left APL-0075 open with the actual preserved photo, upheld decision and attributed
  original/appeal reasons. Dev remains running against Staging. No production or
  hosted release readiness is inferred from these local checks.

## December 14 removal retry correction

- Removal commands previously discarded uncertain intent on navigation or a newer
  record revision. They now retain the immutable command/key and original queue in
  session-object memory. A newer read is not a receipt. Explicit retry sends only
  the retained command, even when current ownership changes; server authorization
  remains mandatory. New commands still require a writable matching record.
- Definitive rejection clears the intent and requires a current read. A confirmed
  receipt stays confirmed even if cache invalidation fails. Unmount aborts local
  observation but retains the uncertain intent; new login/session cannot reuse it.
  The Dev dialog and connected outcome UI expose retry independently of new-action
  eligibility and never reconstruct it from a changed dialog draft.
- All 636 web tests across 117 files, root/web typechecks and lint, source-size and
  hygiene gates passed. New regressions
  cover navigation, late responses, duplicate clicks, changed queue/ownership,
  rejected commands, session isolation and post-receipt read failures.
- Chrome opened synthetic completed SAFE-0074. A one-shot loopback test harness was
  prepared to withhold only its successful reopen acknowledgement. Browser control
  then timed out; no workflow action was submitted and the lost-acknowledgement
  scenario is **not live-qualified**. The helper was removed and the normal Dev
  server restored on port 4313 against Staging. No Staging records, backend flags,
  hosted services, notifications or production were changed by this increment.
- Still open: live controlled failure/retry, durable reload recovery, hosted
  presentation/adapters and login/MFA/role/session acceptance, protected isolated
  PR and exact-head coverage/artifact checks. The hosted entry remains
  `ConnectedWorkspace`, distinct from the redesigned persona Dev workspace; do
  not deploy that older presentation or import Dev impersonation to close the gap.

## December 14 live removal retry acceptance

- Chrome control recovered. A disposable loopback harness reused the existing
  Staging-only proxy, origin/CSRF checks, employee authorization and real database.
  It withheld exactly the first successful acknowledgement for a fixed synthetic
  SAFE-0074 reopen reason; all other requests used the unchanged proxy.
- Reopen saved at 19:04:25 Mountain. Dev showed an unconfirmed outcome and blocked
  different actions. Navigating to Overview and Back retained the original retry
  despite the newer In progress record. Explicit retry sent the identical payload
  and key; both server responses were HTTP 200 with identical receipt bodies.
  The safe probe logged booleans/counts only, never credentials or response bodies.
- Activity showed exactly one reopen with actor/time/reason. The preserved photo
  stayed visible. Record completed removal then restored Completed · removal
  verified without refreshing, retaining the active linked removal and history.
  Completion used existing stored revocation/archive proof; this increment did
  not repeat member download probes or change member/content access.
- No email, push, backend installation, hosted deployment or production change.
  The disposable harness was removed and the normal Staging Dev server restored.
  This qualifies removal lost-acknowledgement recovery across in-app navigation,
  not browser-reload recovery or equivalent report/appeal/submission failures.
- Hosted integration requires the authenticated employee runtime and private RPC
  allowlist to admit the new bounded queue/overview, conversation/history and
  assignment contracts. They currently use local-only gateway routes. Copying the
  Dev transport into hosted code would bypass the intended identity boundary.
  A separately approved Staging-only bridge/runtime installation and rollback
  qualification must precede hosted login acceptance.

## December 15 local recovery and closeout checks

- Restarted the existing employee-login Dev entry on loopback port 4313, fixed to
  Staging. This increment made no Staging database writes, deployment, permission
  changes, member actions, notifications, native builds or production changes.
- Transient report-detail refresh failures now retain the loaded review and owner
  selection with an explicit warning, while blocking new assignment, information
  requests, escalation and decisions. An existing uncertain intent remains eligible
  only for its explicit identical retry. HTTP 401/403/404 remove the protected view.
  Background reads do not manufacture a successful receipt or discard drafts.
- The retained connected record adapters now pass their record-scoped recovery key
  to the existing session-memory command hooks. Appeal tests additionally cover lost
  acknowledgement, navigation, late responses, immutable retry, definitive rejection,
  another case/login epoch and confirmed writes followed by failed refreshes.
  This does not add browser-storage persistence or durable reload recovery.
- Protected media no longer remounts on every detail refresh in the retained connected
  entry. The media viewer is deferred until evidence references exist; restricted
  previews remain opt-in. Collapsed connected case history loads on first expansion.
  The visible design, command contracts and media authorization are unchanged.
- The network-isolated local database closeout suite passed: bounded queue/filter/sort
  reads, permission denials, active eligible owners, stale/concurrent commands,
  identical retry, terminal submissions, member-contract fingerprints and retaining
  rollback. At 10,000 synthetic rows, overview/filtered queue execution was 38/48 ms
  against the existing 1,500 ms bound. These are local timings, not hosted capacity.
- Supported submitted-Doji displays have local regression coverage for question,
  photo, poll, Would You Rather and formatted responses. Unsupported formats now
  say `Format unavailable` instead of misleadingly saying `Written response`;
  acceptance remains blocked. This is not live intake qualification.
- The full web suite passed 121 files / 662 tests with one worker. An earlier
  two-worker run had one password-hint timing failure; its isolated suite passed,
  then the full one-worker run passed without changing that test. The final
  submitted-Doji display suite (8 tests) and command recovery suite (10 tests)
  also passed independently. Root and web typecheck/lint, root source-size,
  hygiene and diff-whitespace checks passed; full coverage remains outstanding.
- The redesigned Staging candidate passed artifact checks at 163.9 KiB sign-in and
  481.1 KiB total (unchanged 180/509 KiB caps), with no Dev transport, mock fixtures,
  embedded credentials or source maps. It was built locally, not deployed.
  The older connected record chunk improved from 9.37 to 7.45 kB gzip and passes
  its 8 KiB cap; the older whole-entry core still fails at 312,244 bytes against
  305,152. No budget was raised and that entry is not release-qualified.
- Chrome's initial automated localhost navigation returned HTTP 403 from the existing
  guard. The owner's signed-in tab later became available and loaded live Staging
  queues. RPT-0086 retained the phone reply, In progress status and available actions;
  SAFE-0088 retained the public reply, unchanged deadline, decision actions and visible
  preserved Doji-mark photo after original deletion. These were readback checks, not
  fresh reply submissions or new no-refresh transition tests.
- RPT-0027 rejected empty assignment with a focused field error. Assign to me populated
  Gavin with `Owner change not saved`; Cancel restored the unassigned record without
  a write. This older pre-preservation fixture still has unavailable original content;
  it is not evidence of archive retention. RPT-0009's Information needed menu offered
  only escalation/restricted safety review, not ordinary decisions or another request.
  No new live role/failure test was completed. The December 14 phone/public
  reply-screen acceptance remains separate evidence.
- Remaining gates: actual employee-browser failure/role/session/competing-reviewer
  checks, fresh intake and supported submission-format coverage, durable reload
  recovery design/authorization, isolated PR assembly, full coverage/exact-head CI
  and separately authorized hosted staging promotion. Do not call moderation closed
  or production-ready from these local checks.

## December 15 decision-recovery preparation

Owner approved preparing an employee-only Staging recovery change with isolated
permission and rollback tests before installation. This is **not installed** and
does not change the Dev screen or authorize a production release.

- The default-off `employee_moderation_recovery_v1` journal preserves the original
  case, command, payload and key. Preparation/read do not perform a decision;
  explicit execution delegates the existing atomic command and commits its receipt
  in the same transaction. Known validation/permission rejections are retained as
  safe codes; unknown failures roll back execution and leave the original intent.
- Recovery is scoped to employee/issuer/audience/case, with fresh employee and
  exact-case authorization on every call. It is available to neither member,
  business, service-role nor developer-persona callers. A fresh authorized session
  for the same employee/application may recover its own intent; revoked identity
  or case access must fail closed. No content enters browser storage or events.
- The isolated server adapter accepts only the fixed Staging project and employee
  application. It checks expiry before/after I/O, strips private exception details,
  and never automatically retries. No HTTP endpoint currently registers it.
- A new reassignment regression exposed that the existing report decision command
  does not itself enforce the current owner. The candidate recovery path now locks
  the report/appeal and ownership rows in the existing command order and requires
  the executing employee to remain the owner before a new decision. Confirmed
  journal receipts do not reexecute. This does not fix or change direct legacy
  command admission; that bypass must be addressed in the protected runtime
  integration before claiming owner-bound end-to-end recovery.
- Member impact boundary: no public/auth/storage function or ACL is replaced,
  and no member-auth, realtime, scheduler, delivery or media contract changes.
  Existing intentional moderation effects still occur only through the original
  authorized commands. Shared database capacity is not physically isolated.
  Recovery uses an indexed single-case lookup, at most one unacknowledged intent
  per employee/application/case, and a 16 KB input limit. Each call also uses the
  existing audited case read. No recurring read or cleanup job is introduced.
- Retaining rollback closes the recovery gate under a transactional lock, leaving
  intents, domain receipts and history intact. Stop using the route before rollback;
  never fall back to a fresh command key for an unresolved intent.

Installation gates remain: exact Staging contract/ACL fingerprints, data/capacity
review, protected runtime route with normal session/CSRF/lease/deadline handling,
browser recovery integration, isolated package/rollback review and explicit
installation approval. Then qualify actual reload/lost-acknowledgement, revoked
access, competing reviewer and identical retry in employee-login Dev against
Staging. Offline SQL success alone does not establish that browser behavior.
No new service, credential, external notification or cloud build is required by
this candidate. Existing notification delivery remains independently gated.

Local validation: `node scripts/test-employee-recovery-database.mts` passed actual
atomic report decisions, appeal uphold, removal closure and submitted-Doji
acceptance/rejection in a network-disabled disposable database. It also passed
concurrent identical execution, fresh-connection recovery reads, changed-payload
denial, owner-change rejection, cancellation, typed rejection, unknown-error
rollback, revoked/limited identity denial, member/business/service-role isolation,
unchanged public/auth/storage definitions and ACLs, and data-retaining rollback.
The shared closeout harness runs the same recovery cases after its wider fixtures.
The final `node scripts/test-moderation-closeout-database.mts` run also passed,
including queue/summary, keyset filtering/sorting, assignment concurrency, stored
references, terminal states and retaining rollback. The focused recovery runner is
explicitly registered in the offline `database` CI job; no hosted credentials or
deployment step was added. Another 34 workflow contract/event/review tests passed.

The four focused employee adapter/package suites passed 51 tests. The recovery
adapter's focused Node coverage was 100% lines/functions and 98.11% branches; this
supplements, not replaces, the repository's 17 independent coverage budgets.
Full root typecheck, root lint, source-size, hygiene and diff whitespace passed;
the added focused database runner also passed tooling typecheck and targeted lint.
No full-coverage or exact-head CI claim is made. The existing Windows-host Dev
listener returned HTTP 200 on port 4313 without restarting it or changing its session.

## December 15 recovery runtime and screen integration

The prepared candidate now has local runtime and browser wiring. It remains
**disabled and not installed in Staging**; no production, member contract,
credential, notification or external service changed.

- The `moderationRecoveryEnabled` switch is separate from the existing workflow
  gate. Its server wrapper requires the exact shared-employee Staging origin,
  audience, issuer and database, then uses the existing cookie/CSRF/lease-fenced
  `/api/rpc` boundary. Covered legacy decision routes return a conflict while the
  gate is enabled, preventing older tabs from bypassing journal/owner checks.
- Browser recovery validates record kind/ID, original key, command and journal
  state. It uses no browser persistence. Reload only reads; explicit retry uses
  the saved key and payload. A failed read is unavailable, not an empty journal.
  A confirmed receipt does not submit another decision. Permission/session changes
  and aborts fence late results. Recovery reads do not renew browser or server idle
  expiry, including when existing foreground/event reconciliation requests them.
- Report, appeal, removal and submitted-Doji controls use the prepared adapter
  when enabled, retaining their existing MUI controls and layout. Nondecision
  report workflows still use their existing contracts. No claim is made that
  information-request or assignment recovery survives a document reload.
- Synthetic tests cover an interrupted prepare, lost confirmation, a new client
  reading the saved result, immutable explicit retry, failed reads, denied
  execution, expired/replaced sessions and the disabled path. The report-screen
  test keeps content visible and prevents new actions while recovery is pending.
- The protected runtime/browser/HTTP suites passed 100 checks. The final full web
  rerun passed 680 tests, including the report-screen and event-driven recovery
  regressions. The final unmount cleanup also passed its 7-test recovery suite.
  An earlier parallel run had one business password-feedback timing
  failure; its isolated rerun and bounded-worker full rerun both passed without
  changing business code. Root/web typecheck and lint, size/hygiene and whitespace
  checks passed during integration; this does not replace exact-head CI or all
  17 independent coverage budgets.
- The redesigned Staging package passed its unchanged isolation and size checks:
  164.1 KiB initial sign-in, 484.5 KiB total compressed JavaScript. The older
  connected artifact built but still failed its core budget (315,472 bytes versus
  305,152); no allowance was raised or release entry silently replaced.
- Dev remained on its existing Windows-host listener (HTTP 200, port 4313) without
  a restart. Only regenerable verification bundles were removed after checking;
  source, credentials, retained evidence and the running Dev cache were preserved.

Still required before installation: a recovery-specific runtime package/drift and
retaining-rollback review, fresh Staging contract/ACL and capacity qualification,
and explicit installation approval. The existing moderation-only package scope
guard intentionally rejects the newly changed HTTP module; do not widen that
guard or reuse its prior approval to deploy this candidate. Then enable matching
server/browser gates and exercise actual employee-login reload, lost response,
revocation, reassignment and identical retry against Staging. Hosted release/entry
qualification remains separate. No live recovery or closeout claim is made here.

The subsequent owner-approved installation is recorded separately in
[December 15 Staging recovery qualification](EMPLOYEE_RECOVERY_STAGING_2026-12-15.md).
That update passed package/capacity/permission/rollback gates and is enabled in
employee-login Dev. Subsequent signed-in interrupted-save, reload and explicit
identical-retry acceptance passed for reports, removals, submitted Dojis and appeals;
the qualification record identifies subsequent live owner-change/revocation and
same-employee fresh-session recovery acceptance. The bundle overage is also fixed
without raising limits. Remaining work is the protected hosted release entry,
isolated exact-head PR/coverage gates and hosted Staging acceptance; production
promotion requires a separate version/binding/rollback review and approval.
