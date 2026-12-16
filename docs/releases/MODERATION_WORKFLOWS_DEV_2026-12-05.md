# Dev removal-request and submitted-Doji walkthrough

Scope: local `portal-development` source, connected to Staging
`ohrcupagdoilkwhecict`. No production deployment or member-auth change.

## December 6 — final submitted-Doji decisions and retained queue

Installed the owner-approved `submitted_doji_terminal_v1.sql` guard and bounded
`development_idea_queue_v1.sql` read in Staging after isolated authorization,
ownership, identical-retry, pagination and retaining-rollback tests. The hosted
transaction rehearsal restored the original definitions before the committed
installation. Fingerprints and grants of all other public/Auth functions remained
unchanged. Production, member commands, scheduling and delivery were not changed.

Only the assigned authorized reviewer can accept or reject a pending submission.
Receipt replay precedes the terminal guard: identical retries return the original
result; changed payloads or new decisions on completed submissions fail without
effects. Accepted/rejected records expose no new decision or reopening actions.
The session-scoped Dev queue retains all statuses with bounded server filters and
pagination. Historical reversal entries remain truthful; the earlier walkthrough
below documents behavior that is now disabled, not a current workflow.

Live Chrome testing accepted `DJ-0043` and rejected `DJ-0045`. Required-response
validation blocked an empty request. Status, response, named activity and available
actions updated without manual refresh. Accepted/Rejected filters and the All queue
retain the completed records. The accepted synthetic pool item was made inactive
under an exact-fixture guard; it had zero scheduled events. No push was claimed.
`DJ-0044` remains rejected with its earlier history; `DJ-0046`/`DJ-0047` remain pending.

The isolated database suite, focused web suites, web/tooling TypeScript, targeted
lint, source-size, hygiene and documentation checks passed. This does not claim a
full repository CI run or hosted production parity. Required-reason reassignment
remains outside the current submitted-Doji command contract.

Rollback checks installed hashes, restores the exact prior command/read definitions
and disables the added queue route/grant without deleting submissions or history.
Private rehearsal, install and final-readback receipts are retained outside Git in
`doji-idea-terminal-20261206`. The terminal command/read installed fingerprints are
`d2a6d79508c71f54b8241e22b19cf58d` / `90ad256159a6f118194cf4388690f722`.

## December 6 — earlier submitted-Doji detail and action qualification

Installed only `development_idea_review_v1.sql` after isolated authorization,
bounded-history, readable-reference and retaining-rollback tests. Hosted transaction
rehearsal rolled back successfully before commit. Fingerprints of existing public,
Auth, staff-workflow and portal-identity functions and grants were unchanged.
The additive function grants only employee execution and is reached only by the
local suggestion-detail alias; announcements and commands retain their routes.

Live Dev Chrome checks used the five existing synthetic Staging submissions
`DJ-0043`–`DJ-0047`, not mock responses. The photo-prompt record `DJ-0044` passed
empty-assignee validation, self-fill without saving, initial assignment, required
decision-message validation, decline, reopen, acceptance into the pool and reversal.
The actual submitter username and named assignment/decision activity appeared with
reasons and timestamps. Acceptance did not publish or schedule the prompt.

A second-tab test exposed a local proxy lease collision: the previous JavaScript
queue coordinated only callers inside one tab. The Dev-only transport now acquires
one same-origin Web Lock before authorization/dispatch, retains server lease/CSRF
checks and does not replay requests. After loading the fix, a second-tab decline
updated the original open record's status, response, activity and available actions
without a refresh or navigation. Both tabs retained their sessions and returned to
connected live-update state. This is local Dev acceptance, not hosted parity.

Final Staging readback: `DJ-0044` declined, linked pool item inactive, zero scheduled
events, six decision entries and one assignment retained. The synthetic submitter
had zero active device endpoints, no legacy push token and zero push claims that day.
The four remaining fixtures stayed pending. Production was not changed.

Validation: the isolated review-read database suite, tooling TypeScript/lint,
37 focused web tests, web TypeScript and targeted ESLint passed. Live presentation
checks covered written response, photo prompt, poll choices, would-you-rather choices
and the exact-word-count rule. This was not a full repository CI or release run.

Remaining boundaries: the current submitted queue returns only pending items;
accepted/declined records remain addressable but need a separately approved bounded
all-status queue read to remain discoverable there. Required-reason reassignment is
not supplied by the current command contract. Live transport fault/replay injection,
all-format acceptance, mobile submission intake and hosted release acceptance are
not claimed by this record. Existing isolated tests cover command failure/retry.

Rollback disables the new Dev alias and runs its retaining route/grant inverse;
it does not delete decisions, ownership or submissions. Private transaction/fingerprint
receipts are retained outside Git under `doji-submitted-flow-20261206`.

## December 6 — Staging requester reply and photo qualification

Owner-approved installation: `safety_removal_conversation_v1.sql`,
`safety_removal_reply_workflow_v1.sql`, and the conversation development route.
The exact overlays passed a hosted transaction/rollback rehearsal before commit.
The existing staff command and report-handoff definitions were fingerprint-checked
before adding owner/waiting-state guards; their originals are retained for rollback.
The new staff read retains the existing database-issued readable reference after
its authorized base read. No public receipt authority enters the employee gateway.

Only Staging `safety-removal` was deployed. Its exact origin is
`http://127.0.0.1:4313`; the isolated Managed Turnstile widget permits only
`127.0.0.1`, with pre-clearance disabled. Server secrets stay in Staging Edge
configuration. Production widgets, function, SQL, settings and member authentication
were unchanged. No email/push sender, paid build or new paid service was enabled.

Synthetic case `SAFE-0052` (`9367ce51-8d9b-4fe3-8d96-fae9fd019cb8`) concerns
post `28f6ea86-e7d9-40fc-88b2-e7ce5a0be28d`, an actual actor-owned JPEG of the
non-personal Doji mark. The post uses the normal upload reservation/ownership
contract. An initial fixture upload did not satisfy that contract and was not used
as evidence. No upload validation was bypassed. The exact-target UI handoff linked
report `3f208035-34b6-4196-8eb3-fc68f8112544` and captured its preserved evidence.

Live Chrome acceptance, not mocked responses:

- Self-fill and Assign saved Gavin as the request owner.
- Exact-target inspection and confirmed report creation displayed the actual
  preserved photo inside the removal request. Collapse/Show retained its details.
- Request information saved through the portal. Information needed disabled
  ordinary actions while the linked photo and original complaint stayed visible.
- The private receipt form loaded the question and accepted a requester reply.
  The already-open staff record changed to In progress, displayed the paired
  question/reply with names/times, and restored Request information, Record completed
  removal and Close request without refresh or navigation.
- Activity showed the original receipt, assignment, content identification,
  information request and requester reply with actor/time attribution.
- Empty required fields were rejected before sending. An incorrect private receipt
  code returned a generic denial without exposing case data.
- A second request/reply cycle repeated the no-refresh transition and retained both
  exchanges. Final database readback confirmed two replies/two reply-history entries,
  unchanged complaint/owner/deadline, zero alert rows, and a valid retained-media hold.
  Downloaded Staging photo bytes matched the original fixture SHA-256. Missing-origin
  and missing-verification Edge requests were denied. The unused initial fixture
  upload was removed after verifying it had no evidence hold or upload reservation;
  the linked photo and case history remain intact.

Validation: 159 Edge regression tests, 22 focused web tests, web TypeScript and
targeted web ESLint passed. Tooling TypeScript/lint, source-size, hygiene and
diff-whitespace checks also passed. Offline database suites cover permissions, stale-question
rejection, identical retry, changed retry denial, owner/deadline/complaint preservation,
waiting-state guards, bounded projections, readable references and retaining rollback.
Live transport fault/replay injection and final removal/appeal were not performed
in this reply qualification; they are not claimed by these results.

Rollback: close the Edge reply gate and SQL setting; retaining SQL inverses restore
the guarded staff definitions without deleting replies/history. Private originals,
deployment receipts, the isolated widget backup and synthetic receipt are retained
outside Git in the restricted `doji-removal-replies-20261206` qualification directory.
This remains local Dev against Staging, not a hosted portal or production release.

The sections below retain the December 5 baseline and preparation evidence;
their then-uninstalled removal candidate is superseded by this qualification.

## Presentation and commands

Both routes use the shared MUI case layout: Back outside the persistent left
details card, assignment/actions beside the record, persistent review content,
and expandable Activity. Existing authorized reads and atomic commands are reused;
no new database function or permission was installed.

Submitted Dojis show the prompt, format/options, submitting member and current
decision. Acceptance enters the eligible pool; it does not directly publish or
schedule. Unsupported formats and server-blocked decisions remain unavailable.
Removal requests show the original request, receipt response and linked protected
content when available. Recording removal is distinct from performing removal.

Existing-contract limits remain visible rather than simulated: removal ownership
supports self-assignment only; requester replies are not collected in this flow;
activity reads omit named actor attribution. Idea reassignment with a required
reason is not supported, so this UI only exposes initial assignment. These gaps
need separately scoped backend work before a completeness/parity claim.

## Hosted synthetic fixtures

Source: `supabase/overlays/moderation_walkthrough_staging_fixture.sql`.
Rollback rehearsal passed, followed by one committed creation. The retained SQL
defaults to rollback and rejects replay. Receipt tokens were random and not emitted.
The synthetic submitting account had no active push endpoints; admin-email
configuration was absent. No external alerts were enqueued. Existing records were
not deleted or overwritten. Fixture references are database-issued, not UI data.

| Reference | Record UUID suffix under `99450000-0000-4000-8000-` | Scenario |
| --- | --- | --- |
| DJ-0043 | 000000000001 | Question |
| DJ-0044 | 000000000002 | Photo prompt |
| DJ-0045 | 000000000003 | Four-option poll |
| DJ-0046 | 000000000004 | Would-you-rather |
| DJ-0047 | 000000000005 | Exactly-three-word response |
| SAFE-0048 | 000000000101 | Unassigned synthetic removal request |
| SAFE-0049 | 000000000102 | Requester-information workflow |
| SAFE-0050 | 000000000103 | Review-assessment exercise |
| SAFE-0051 | 000000000104 | Close-without-removal exercise |

All removal complaints explicitly identify themselves as synthetic and contain
no harmful or intimate media. No submitted idea was accepted into the live pool
during fixture creation. Do not replay the SQL to reset states; retain history and
use normal authorized actions for walkthroughs. Any later fixture cleanup must
be exact-ID scoped and preserve linked evidence/audit retention requirements.

## Validation

Initial checks: 64 focused web tests (actions/state restrictions, read contracts,
existing report/destination regressions and connected-source boundary), web
TypeScript, targeted ESLint, source-size and repository-hygiene gates passed.
Live Chrome verification on Staging:

- SAFE-0049: empty assignment produced an inline error; self-fill did not write;
  Assign saved Gavin as owner. Start review and Request information saved through
  the existing commands. Status, requester response and Activity updated without
  refreshing. While waiting, the ordinary action menu offered Resume review only.
- DJ-0045: empty assignment validation, self-fill and saved assignment passed.
  The acceptance dialog showed eligible-pool semantics and rejected a blank member
  response. It was cancelled without acceptance; the record remains assigned and
  pending a decision. The other four ideas remain unassigned and pending.
- SAFE-0048, SAFE-0050 and SAFE-0051 remain received/unassigned for walkthroughs.

The eight action/validation tests and targeted ESLint were rerun after the final
labels/state-reset edits; they passed. Source-size, hygiene and diff-whitespace
checks also passed. Final acceptance/rejection, content removal and reopen were
not executed in this walkthrough. No email, push, publication or scheduling was
performed.
This is Dev walkthrough preparation, not production release qualification.

## Requester replies and submission presentation — prepared, not deployed

Dev now renders submissions as MUI prompt cards with the actual submitting member,
response format and option list. Photo suggestions are prompts, not fabricated
photo uploads. Chrome verified DJ-0045 from Staging after the presentation change.

The additive `development_idea_review_v1.sql` read combines the bounded existing
assignment and editorial histories, with actor/owner names and timestamps. Its
route and grant rollback retains all history. It is not installed in Staging;
the current Dev read still explicitly shows decision-only Activity.

`safety_removal_conversation_v1.sql` prepares a private, receipt-authorized reply
store and atomic command. A reply is bound to the latest information request and
an immutable command key. Exact retries return the same receipt; changed replays,
closed cases and stale questions are denied. The original complaint, owner and
deadline are preserved. The same transaction records history and emits the existing
identifier-only `moderation.safety.updated` event. Staff and public projections are
separate and capped at 30 exchanges/messages. Public responses exclude staff names,
internal notes, contact details and evidence. Rollback closes admission, retaining
replies/receipts/history. The separate development route exposes only the staff read.

The existing Edge source accepts `conversation` and `reply` only when
`SAFETY_REMOVAL_REPLIES_ENABLED=true`, retaining exact-origin and server-validated
Turnstile checks. Existing submit/status behavior remains covered by regression tests.
The Dev-only `/removal-reply.html` entry uses MUI and the fixed Staging endpoint;
it has no employee session, local storage, URL secrets, uploads or automatic write
retry. `DOJI_STAGING_SAFETY_SITE_KEY` is a public widget key only. Without it the
form stays disabled. Do not use a production widget/secret or bypass verification.

Live read-only metadata checks found **no** `safety-removal` Staging function and
**no** Staging safety/Turnstile secret names. No SQL, function deployment or secret
configuration was changed for this preparation. Installation and isolated security
configuration remain approval gates. After installation, Dev must explicitly route
`get_admin_safety_removal_v1` to `get_admin_safety_conversation_v1`, and only
suggestion editorial reads to `get_admin_idea_review_v1`; do not switch these reads
before their contracts are installed and enabled.

Validation: 159 Edge tests and 39 focused web tests passed; web and tooling strict
typechecks and targeted web lint passed. Offline PostgreSQL tests cover requester
authorization/replay/deadline preservation and staff read permissions, restricted
case denial, named attribution, revocation and retaining rollback. No hosted
requester reply, automatic staff refresh, linked-picture removal workflow or public
abuse-protection acceptance has been completed for this candidate.

Remaining qualification: prepare a new synthetic receipt whose private code can
be retained securely (the prior fixture codes were not retained); link a verified
harmless Staging target using the existing exact-target handoff; prove its actual
review image; request information in the portal and reply from the receipt form;
verify conversation/status/actions update without refreshing, replay/conflict
handling and retained evidence. Existing staff-command waiting-state enforcement
and urgent-protection paths also require qualification before completeness claims.
No production or member-login changes are authorized by this record.
