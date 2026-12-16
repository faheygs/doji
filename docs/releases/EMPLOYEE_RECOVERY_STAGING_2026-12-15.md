# Employee decision recovery — Staging qualification

Owner approved installation only after package, capacity and retaining-rollback
checks passed. Scope is the private employee journal, existing employee runtime
and employee-login Dev. No production, member authentication, shared Worker,
notification, paid build or new service changes were made.

## Installed state

- Exact project: `ohrcupagdoilkwhecict`. The additive journal was installed disabled,
  then enabled after the qualified `employee-portal-v2` version 79 replaced 78.
  Downloaded deployed source matches the candidate SHA-256 byte-for-byte.
- Only `doji_employee_application` can execute recovery. Member, business,
  developer and service roles cannot call it or read/write the journal tables.
  Existing public/auth/storage/private-identity function definitions, owners and
  ACL fingerprint stayed `41b5e586f1252646632d481a743b791e`.
- Employee-login Dev enables the browser route; persona Dev does not. Report
  decisions, appeals, removal commands and submitted-Doji terminal decisions use
  it. Report information requests/assignment and submission assignment still use
  their existing paths; full-reload recovery for those is not claimed.
- Covered direct employee decision routes are rejected while recovery is enabled.
  The older hosted frontend has not been promoted and cannot use those legacy
  saves. Use employee-login Dev for this qualification; production is unaffected.

## Qualification

The recovery-specific builder compares freshly captured deployed module bodies.
It permits three added recovery modules and only four exact existing expressions:
the fixed SQL allowlist entry, runtime wrapper, Staging entry flag, and exclusion
of automatic recovery reads from idle-session renewal. It rejects other login,
session, provider, permission or dependency drift. The older moderation builder's
scope guard was not widened. A shared fixed-SQL module avoids incidental bundler
renaming of unrelated authentication code.

The installed CLI needed refreshed local Staging connection metadata in the
isolated capture directory; the repository's connection and production were not
relinked. An initial read-only check used an incorrect editorial version type;
the final qualifier derives signatures/argument names from the maintained contract
registry and passed. No failing preflight installed anything.

Fresh capacity: 51,918,515 database bytes, 20 of 60 connections, no employee
connection at the sample, employee login limited to two connections. The package
is 120,283 bytes with unchanged dependencies and no extra function or scheduled
work. The journal uses actor/resource indexes, bounded payloads and existing short
transactions. This is bounded Staging-test capacity, not a production load test.
Limits were checked against [Supabase database guidance](https://supabase.com/docs/guides/platform/database-size)
and [Edge limits](https://supabase.com/docs/guides/functions/limits).

Exact installation, permissions and disabling rollback were rehearsed inside a
Staging transaction that rolled back completely. The subsequent installation
and gate activation rechecked the captured fingerprint. Anonymous same-origin
requests still return 401 and cross-site requests 403.

Local validation passed:

- Owned network-disabled database: actual report/appeal/removal/Doji commands,
  concurrent identical execution, immutable payloads, owner changes, revocation,
  retained uncertain outcomes and receipt-preserving rollback.
- 88 focused package/runtime/HTTP/restricted-SQL tests; package scope tests also
  reran after formatting. Tooling/portal typechecks, root lint and source-size checks.
- 21 focused web recovery and transport tests, including employee-only activation.
  Web typecheck/lint and final repository hygiene/link/whitespace checks passed.
  The earlier full integration run passed 680 web tests; these new checks do not
  replace exact-head CI or the 17 independent coverage budgets.

## Live employee acceptance

December 15 evening (America/Denver), Chrome used the owner's normal employee
login against Staging. For each synthetic record below, a temporary local-only
transport probe forwarded the real authorized request once, then withheld its
successful acknowledgement. It was restricted to one exact test record at a time.
No authentication, CSRF or server permission checks were bypassed.

Each test lost the preparation acknowledgement, reloaded the whole document,
retained the pending original action without executing it, then explicitly retried
that action. The execution acknowledgement was also withheld. A further full reload
recovered the confirmed receipt without a second decision or retry control.

| Record | Action and recorded time | Live result |
| --- | --- | --- |
| SAFE-0088 | Reopen, 20:49:05 | In progress; original owner, requester conversation and preserved photo retained. Earlier escalation at 20:46:16 and closure at 20:47:16 remain separate attributed actions. |
| RPT-0086 | No violation, 20:50:33 | Completed; original complaint and physical-phone reply retained; one decision in Activity. |
| DJ-0064 | Reject, 20:55:40 | Rejected; one attributed reason/history entry and no further decision action. |
| APL-0092 | Uphold, 21:01:48 | Decision upheld; independent employee reviewer, original and appeal reasons shown separately, one appeal outcome and no further decision action. |

The appeal uses a new explicitly labelled historical fixture linked to RPT-0091.
Its original reviewer/decision are seeded scenario data, not an action actually
performed by that employee; no current image was removed or account penalized.
A Chrome interruption during an earlier DJ-0064 attempt was checked against the
journal before continuing: no decision had been submitted by that attempt.

Bounded Staging reads confirmed exactly six journal entries: the three distinct
SAFE-0088 actions and one each for the other records. All are confirmed with no
rejection. Immutable retry keys are respectively `0c456e85-b4da-4bd6-a457-59d1604f5405`,
`3a669625-3a19-4e85-b741-2b84cce3c3d8`, `8c778318-148e-40e8-9509-fb0b619be2ed`
and `90b7d94a-2ded-471a-9d63-dd81db852ed1` for the four recovery scenarios.
The temporary transport probe was removed after qualification.
The final normal Dev view showed SAFE-0088's requester reply, enabled Actions,
unchanged owner and the retained photo loaded at its original 256 × 256 dimensions.
Domain reads independently confirmed one report decision with no account action,
one each of the three removal history actions, one submitted-Doji rejection audit,
and one upheld-appeal notice with distinct reasons and an independent reviewer.

Live testing exposed a silent-save race: a dialog's captured callback retained an
obsolete background-fetch flag after its fresh-record check finished. Admission
now checks the current query-cache fetch state. The regression failed before the
fix and passed afterward. There is no automatic consequential retry.

Final validation: 683 web tests in 124 files passed with four workers; root and
web typechecks/lint, source-size, hygiene and whitespace gates passed. The default
parallel web run had one unrelated business-password feedback timing failure;
its isolated 11-test rerun and the bounded-worker full rerun passed without
changing business code or weakening assertions. These local checks do not replace
exact-head CI or the independent coverage budgets.

### Live ownership and permission loss

RPT-0027 was used for two further synthetic pending-decision tests. This is an
older photo fixture whose original content predates evidence preservation; it is
not the preserved-photo acceptance case. No media or account action was performed.

- Prepared action `39ee3b03-a5e3-457d-9373-33ccbeae1715` retained its payload
  fingerprint `40bff0770c4ab8043054789032d79ec2` after a lost acknowledgement and
  full reload. A second employee tab reassigned the case from Gavin to Kedd with
  a required recorded reason. Gavin's explicit identical retry was rejected with
  `42501`; refreshing acknowledged that rejection, kept Kedd as owner and left
  ordinary actions disabled. The database confirmed zero decisions. Ownership was
  then restored to Gavin through the normal reasoned reassignment flow.
- A second prepared action, `006c88ee-99df-4bef-815b-2cf7c82a9648`, retained
  fingerprint `1649195aa4ae87b6b9886ea459e11ea1`. Temporarily disabling only Gavin's
  existing Staging employee grant made explicit retry end the employee session
  and remove all protected report content. The pending action remained prepared,
  unchanged and unacknowledged; the database still contained zero decisions.
  The exact prior active/super-admin grant was immediately restored and verified.
  WorkOS credentials, member identity and production permissions were untouched.
- Reload after restoration required sign-in. After the owner authenticated again,
  Chrome restored that same pending action with ordinary actions blocked. A bounded
  Staging read confirmed it was still prepared with the identical fingerprint and
  zero decisions: signing in did not execute it. One explicit retry completed the
  report at 22:57:11 Mountain time. A further full reload retained Completed and
  the original rationale/member notice, removed Retry, and displayed one decision
  attributed to Gavin in Activity. The only terminal menu option was Reopen review
  (keep enforcement), which was not invoked. The final database read confirmed
  exactly one decision and the original intent confirmed with unchanged payload.
  No account enforcement occurred. This qualifies same-employee fresh-session
  recovery, not a different employee inheriting the intent. Isolated tests also
  cover replaced-session late-result fences.

### Bundle-size blocker

The connected entry exceeded its existing core and total limits. Vite 8's installed
Rolldown `output.codeSplitting.groups` now consolidates UI primitives shared by at
least eight chunks, while retaining their dependency closure. Route-only controls,
charts and authenticated workspace remain deferred. No size limits, UI components,
features, dependencies or release destinations changed. The optimization applies
only to `connected` mode; the redesigned moderation entry is unchanged.

- Connected artifact: 173.7 KiB sign-in (180 limit), 499.0 KiB total (509 limit);
  the unchanged 298 KiB core limit and every deferred-feature budget pass.
- Redesigned Staging artifact: 164.1 KiB sign-in and 484.5 KiB total; isolation and
  credential/fixture exclusion checks pass.
- An exploratory split that excluded recursive dependencies passed size checks but
  failed real browser startup. It was discarded. The retained split rendered its
  expected unconfigured boundary in Chrome without a new startup error.
- `connected-initialization.ts` now executes emitted entry/deferred modules in an
  isolated DOM with network denied. It detects the discarded split's initialization
  error and passes the retained artifact, which renders without any backend call.
  This supplements browser verification; it is not authenticated hosted acceptance.
- Final full web run: 683 tests in 124 files. Root/web typechecks and lint, source
  size, hygiene and whitespace checks passed. No cloud build or deployment occurred.

Report information requests and assignments remain outside the durable decision
journal. The requested live fresh-session acceptance is complete; the bundle
overage is no longer a blocker. Remaining release work:

1. The protected Staging packager still builds `connected.html`/`ConnectedWorkspace`
   and does not emit the moderation workflow/recovery flags. Integrate the tested
   redesign into that release path, with its existing origin/proxy/CSP/isolation
   checks; do not simply deploy the Dev entry or revive the older decision routes.
2. Isolate the moderation changes from the combined dirty checkout and pass the
   exact-head protected application, coverage, database and web-migration checks,
   including all independent coverage budgets and release-package regressions.
3. Qualify the approved hosted Staging artifact through real employee login,
   ordinary/restricted permissions, session lifecycle and workflow/retry smoke
   checks. Local Dev acceptance is not hosted release parity.
4. Separately review backend/frontend promotion versions, environment bindings and
   retaining rollback, then obtain production rollout approval. Nothing in this
   qualification authorizes production promotion.

## Recovery and retained evidence

Private captures/qualification receipts are outside Git under
`%TEMP%/doji-employee-recovery-20261215`: `before`, `candidate-final`, `after`,
and the deployment receipt. No runtime secrets were exported. The SQL inverse
`employee_moderation_recovery_v1.rollback.sql` stops admission while retaining
all intents, business decisions and receipts. Stop browser admission before
disabling it. Never switch unresolved intents to the legacy route with a fresh
key. Reconcile retained intents before restoring the captured version 78 runtime;
keep affected decision actions blocked until safe reconciliation is possible.
