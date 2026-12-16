# Employee moderation integration — Staging only

Owner-approved scope: connect the redesigned moderation UI to existing employee
password/MFA/session/permissions in Staging. No member authentication, production,
email/push, paid build or new service changes. This record is evidence, not an
instruction to replay installations.

## Source and boundaries

- Shared connected presentation/clients moved from admin `dev/` into `src/review/`.
  Both local entries use it. Persona selection/transport and offline fixtures stay
  separate; source-graph and browser-artifact tests reject those dependencies.
- `ReviewSessionView` reuses `EmployeeAccess`; real-login Dev uses the fixed
  localhost relay and existing Staging employee application. Existing server-owned
  roles, MFA, CSRF, session fencing and audited command rules remain authoritative.
- Fourteen fixed queue/overview, conversation/history and assignment operations
  now have a gated employee adapter and private SQL bridge. The bridge resolves
  existing employee identity, restores all prior request claims and delegates to
  existing commands. No member/business/developer role can execute this bridge.
- Vite `moderation-staging`/`review.html` prepare a separate Staging-only candidate.
  The normal protected Pages builder and production entry are unchanged; the older
  hosted presentation has not been replaced by this local source increment.

## Installed and verified

- Exact project `ohrcupagdoilkwhecict` only. Preflight verified all fourteen signatures,
  argument names, prerequisite gates and restricted employee login. All existing
  public/auth/storage/private-identity function definitions, owners and ACLs are
  fingerprinted and unchanged after installation/activation.
- The additive SQL was installed with access off, checked for employee-only execute,
  and enabled after the bounded employee runtime package deployed as version 78.
  Live anonymous
  same-origin session requests still return HTTP 401; invalid provenance returns 403.
- Before deploying, the package compared the freshly captured version 77 runtime
  against maintained source by normalized module bodies. Only moderation adapter,
  contracts, restricted SQL, runtime flag and Staging-pinned entry changed; existing
  auth/resource/monitoring modules and pinned dependencies did not drift.
- The initial installer failed without leaving objects: JavaScript replacement
  strings collapsed SQL dollar delimiters. Callback replacement, a regression test
  and an exact rollback-only rehearsal corrected it before successful installation.
- Chrome verified the actual employee sign-in form at `http://127.0.0.1:4313`.
  The relay initially rejected Cloudflare's upstream `__cf_bm` cookie. It now drops
  that infrastructure cookie, never stores/forwards it, and still rejects malformed
  employee cookies and other unexpected cookies. Nine isolated relay tests pass.
  Provider reference: [Cloudflare cookie documentation](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/).

## Tests and remaining gates

- Isolated database closeout passed: exact contracts, missing MFA/wrong audience,
  role denial, bounded reads, identical assignment retry, claim restoration,
  unchanged member contracts and retaining rollback.
- Employee runtime/adapters, package scope and immutable transport retry/session
  regressions passed. Final web run: 645 tests across 118 files. Root/web lint,
  portal/tooling/web typechecks, source-size and hygiene/link checks passed.
  The separate redesign artifact measures 162.3 KiB sign-in and 477.9 KiB total
  gzip, within existing 180/509 KiB caps, with no Dev transport, fixture, source-map
  or embedded-secret inputs.
- Real employee sign-in succeeded; signed-in acceptance is partial. RPT-0024
  passed empty-assignee validation, unsaved Assign-to-me selection, assignment to
  In progress, an information request to Information needed, and attention
  escalation retaining owner/waiting state. Conversation and actor/time/reason
  activity updated without manual refresh. Ordinary decision/request actions were
  absent while awaiting a response. No employee credentials were read or synthesized.
- After the owner signed in again, SAFE-0074 passed reopening at 20:24:42 Mountain
  and completion at 20:25:05 on December 14. Status/actions updated without refresh,
  Gavin remained owner, and both named/timed reasons and requester responses appeared
  in Activity. The preserved photo stayed visible after original deletion. Existing
  active removal/access-revocation proof remained in place; this pass did not rerun
  the separate member-download probes recorded in the December 13 receipt.
- DJ-0046 passed assignment and terminal rejection at 20:26:19; DJ-0047 passed
  terminal acceptance at 20:33:11. Each updated status/actions and named/timed reason
  history automatically. Both remained in the all-status queue, with no reopen or
  reversal action. DJ-0047 was eligible but explicitly not scheduled or published.
- Removal dialogs now use the existing command validator to disable the standard
  MUI submit button until all required fields are valid. Blank/conditional completion
  and explicit uncertain identical-retry regressions passed (13 focused tests).
  The disabled-to-enabled transition was also verified on the live completion form.
- The readable-ID issue was an employee-dispatch projection gap, also affecting
  the submitted-Doji queue. A post-authorization projection now returns existing
  stored report/appeal/submission references. It performs no reference allocation
  or record update. Offline tests verified actual reads, denied actors/MFA/roles,
  unchanged public/member definitions and ACLs, drift rejection and exact rollback.
  A fresh Staging capture and rollback-only rehearsal preceded installation;
  pre/post fingerprints confirmed unchanged other functions, permissions and stored
  references. Chrome then showed RPT-0024 in detail and DJ references in the queue.
- Final post-fix checks passed: 645 web tests across 118 files with two workers,
  web typecheck/lint, strict tooling typecheck, targeted root lint, source-size,
  hygiene/link checks and diff whitespace. The first default-concurrency web run
  had one unrelated business password-strength timing failure; that suite passed
  alone and the full two-worker rerun passed without changing its test or code.
- APL-0075 also displayed the stored appeal and linked report references, distinct
  original/upheld reasons, attributed history, no terminal decision actions and a
  loaded 256x256 preserved photo after deletion. That was a read-only check of an
  earlier persona decision, not a new employee decision.
- Hosted Pages promotion still requires a reviewed isolated PR, exact-head checks
  and explicit release. Existing connected-artifact record budget failures from the
  broader dirty source remain a separate release blocker; no cap was relaxed.
- Durable uncertain-command recovery across full reloads remains open. Existing
  same-session navigation recovery is preserved, not a claim of durable recovery.

## Fresh employee-session workflow acceptance

December 14, 2026, Mountain time. Chrome remained signed in as Gavin through the
real employee password/MFA session; no employee credentials or assurance were
synthesized. All commands affected synthetic Staging cases only.

| Case | Observed result |
| --- | --- |
| APL-0082 | Empty assignment showed the inline error; Assign to me only populated the field until saved. Assignment changed Pending to In progress. Blank appeal reason disabled confirmation. Uphold completed at 21:17:40, updated the screen without refresh, retained Gavin as owner and removed decision actions. |
| APL-0084 | Independent-owner assignment and reversal completed at 21:18:58. The screen immediately showed Decision overturned, the separate appeal reason and Gavin/time, while preserving the original reason. No terminal decision actions remained. |
| SAFE-0066 | Gavin requested fresh information at 21:19:43. Information needed blocked ordinary actions. The synthetic receipt command replied at 21:21:11; the unchanged open screen automatically showed the reply, In progress and enabled review actions. The retained photo, original complaint, owner and deadline remained. |
| RPT-0024 | The explicitly approved synthetic member-role command replied at 21:23:14. The open employee screen automatically showed Response received, In progress and restored review actions. Gavin then closed without action at 21:23:41. Completed state, preserved original complaint, conversation, named/timed activity and the separate recorded decision were verified in Chrome. Only the existing reopen action remained. |

The two appeal prerequisites were explicitly labeled seeded historical scenarios,
with Kedd as the original fixture reviewer; they were not actual earlier decisions
performed by Kedd. A rollback-only fixture rehearsal preceded insertion. Actual
appeal decisions used Gavin's employee session without an independent-review override.
Read-only database verification found one employee receipt and one in-app notice
for each appeal, original decision states active/reversed respectively, distinct
original/appeal reasons, one report decision and one response for each reply key.
Both synthetic accounts remained unbanned. No external email/push was sent.

Reply-boundary distinction: the removal response exercised the existing private
receipt command, not the public Edge/Turnstile form. The report's seeded reporter
has no login password; the permission check initially rejected a simulated member
context. Only after explicit owner approval was that bounded Staging member-role
command test rehearsed and committed. Both reply tests checked identical retry
without duplicate history, ownership changes or complaint changes. Neither is
being claimed as a fresh phone/member-sign-in or public verification-widget test.

Dev `/removal-reply.html` now selects the receipt-only entry in employee-login mode
as well as persona mode, with the existing isolated public Staging widget key and
no employee controller/cookies sent to the requester endpoint. Exact-route,
hosted-entry exclusion and existing uncertain-reply tests passed. Automated initial
navigation was rejected by the unchanged localhost security guard; fresh public-form
browser acceptance still requires normal user navigation and verification. The
employee session/server was not restarted to work around that boundary.

Final checks after the requester-entry change passed: 647 web tests across 119
files, web typecheck/lint, source-size, repository hygiene/local documentation links,
and diff whitespace. The Dev server remains running against Staging.

Private fixture inputs and final database verification are retained in the existing
Staging recovery area under `employee-moderation-2026-12-14/workflow-acceptance`.
They are evidence, not instructions to replay fixture creation or replies.

## Actual phone and public reply-screen acceptance

December 14, 2026, Mountain time. The same employee-login Dev server remained
connected to Staging; no server restart or reviewer-page refresh was used.

- **RPT-0086:** Gavin assigned the synthetic report at 21:48:03 and requested
  information at 21:48:21. The owner replied from the physical iPhone, signed in
  as `@iphonestage2`, with `Phone reply 86 received.` at 21:50:07. The open Chrome
  record automatically showed Response received, In progress and restored review
  actions. Activity attributed the request to Gavin and response to iPhone Stage 2.
  The owner confirmed the response text appeared on the phone. A bounded read found
  exactly one request/response, unchanged owner and original complaint. No synthetic
  member-role reply command was used for this case; a new member login was not tested.
- **SAFE-0088:** A rollback-rehearsed synthetic fixture linked the existing harmless
  preserved Doji-mark photo. Gavin assigned it at 21:57:11, started review at
  21:57:32 and requested information at 21:57:57 through the employee UI. Information
  needed left only urgent escalation available. The actual `/removal-reply.html`
  screen validated its private receipt through the fixed Staging Edge endpoint and
  the normal Turnstile widget, which completed without manual challenge interaction.
  Its public conversation excluded internal review notes and employee identity.
  Sending `Public form 88 confirmed. The retained photo is the harmless Doji mark;
  please continue this Staging test review.` at 21:58:25 showed the receipt success
  message. Without reloading or navigating the reviewer record, Chrome showed the
  response, In progress and Request information / Record completed removal /
  Close without removal / Urgent escalation. Activity recorded Requester replied ·
  review resumed. The retained photo stayed visible; complaint, Gavin ownership and
  the December 16 21:56:47 deadline were unchanged. A second public Check request
  showed Under review and the stored response, with no second-response input.
  Read-only database verification found exactly one reply and one reply-history entry.

The older SAFE-0066 fixture used a 43-character private code, whereas real public
intake and reply validation require 64 hexadecimal characters. It was not modified;
SAFE-0088 uses the existing public receipt format. No validation was loosened or
old credential rotated. SAFE-0066 retains its pending test information request.
Fixture creation rehearsals consume reference-sequence values on rollback; they
do not create additional visible cases. Private fixture/recovery inputs remain
outside Git in the existing OS-temporary `doji-reply-screens-20261214` evidence area.

These checks qualify actual reply screens in Dev against Staging, not a hosted
Pages deployment or production. No email, push, new build, production change,
permission change or new moderation action on member content was performed.

## Retaining rollback

Disable/revoke only `employee_moderation_bridge_v1.rollback.sql`, stop using the new
employee routes, and restore the captured version 77 employee runtime package if
needed. Do not remove reports, preserved media, decisions, identities or receipts.
Private before/after packages and verification hashes are retained outside Git;
the existing protected Staging recovery area contains
`employee-moderation-2026-12-14/before` and `after`, plus the gate/permission receipt.
No hosted secrets were exported. Production and member sessions are unchanged.

The later readable-ID correction has a separate exact-definition inverse generated
by `scripts/employee-record-references.mts`. Its capture, installation, rollback-only
rehearsal and verification are retained in the same private recovery area's
`references` directory. Restore only that captured employee function if needed;
do not remove reference rows or replay the original registry overlay. The local
required-field UI correction is independent of this database correction.
