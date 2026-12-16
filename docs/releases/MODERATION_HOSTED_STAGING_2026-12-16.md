# Moderation hosted Staging deployment and acceptance

Scope: the owner authorized hosted admin Staging deployment and synthetic workflow
acceptance. Production, member binaries, shared backend installation, notification
sends and other portal completion were excluded. No production-ready claim is made.

## Deployed version and rollback

- Protected [PR #119](https://github.com/faheygs/doji/pull/119) merged as
  `861d3c5cb9ee8744c65087ca9beaf7338c4042d1`.
- Exact-head application, coverage, database and web-migration checks passed on PR
  run `49738898903` and main run `49741822804`; all 17 independent coverage budgets
  remain unchanged. Main web qualification included 684 unit, 206 browser,
  three Staging-adapter and two exact-package tests.
- [Staging deployment run](https://github.com/faheygs/doji/actions/runs/49743975936)
  passed plan, package, deployment and verification. Hosted `release.json` matched
  the main SHA and Staging target at `https://admin-staging.dojipro.com/`.
- Pages project `doji-admin-staging`, deployment
  `5752535c-e7f0-4c71-a321-72c63ed20dcb`; retained predecessor
  `abeb0068-7bcb-4ea8-8918-e997a4272ad1` is the independently gated rollback target.
  Package SHA-256 `db4542b2bad1572f7322947a35ea0494c3e90a87bf684db0d0bdb89c3f866923`.
  Existing employee Staging workflow/recovery backends were not redeployed.
- No production artifact was emitted. Sign-in/total bundle measurements were
  164.1/484.5 KiB under unchanged 180/509 KiB limits. Deployment verification also
  checked bindings, assets, security headers and unauthenticated/cross-origin denial.

## Signed-in hosted acceptance

The owner signed in through normal employee authentication. Tests used Chrome and
existing synthetic Staging records, not impersonation or fixture-backed screens.
Ordinary action completion and the cross-tab check below used no browser refresh.

| Record | Observed result |
| --- | --- |
| RPT-0009 | Waiting conversation stayed visible. Ordinary close/removal/repeated information-request actions were absent; documented escalation remained available. |
| RPT-0053 | Empty assignment produced the explicit assignee error. Assign-to-me populated the field; saving moved Pending to In progress. Required decision fields gated submission. Close without action completed, retained owner/history/original complaint/photo, and survived an intentional full reload without another submitted command. |
| SAFE-0088 | Existing public reply, original complaint and preserved photo were visible. Completion required rationale, response and access-verification evidence. Blank completion was disabled; this dialog was cancelled. |
| SAFE-0074 | Reopened the synthetic completed request and completed it again through employee UI. Owner and active underlying removal stayed intact, with preserved photo visible throughout. Completion referenced the fixture's previously verified access revocation; no new member-download probe was run in this pass. |
| DJ-0065 | Assignment enabled only Accept/Reject. Empty decision was disabled. Accept dialog was inspected and cancelled; Reject committed with a test-specific member response. Final record had no reopening/reversal action and retained actor/reason/history. |
| DJ-0063 | A separate tab assigned and rejected the synthetic accessibility prompt. The already-open Submitted Dojis queue updated to Rejected without navigation or refresh. Both tabs reported connected live updates; captured error logs were empty. |
| APL-0075 | Completed appeal exposed original and appeal reasons with distinct actors/timestamps and reassignment history. The preserved 256-by-256 photo rendered after original deletion and remained mounted while Activity opened. No appeal decision was changed. |

Accepted/rejected submissions remained visible. Empty open appeals showed a labelled
empty state, not failed-read-as-empty. Queue pagination retained the 20-row default.
RPT-0053's harmless-image closure did not complete its separately linked removal
request; SAFE-0074 uses a different report and retained its active removal decision.

Previously qualified phone/public-form replies and controlled permission/session,
lost-acknowledgement and explicit retry scenarios are recorded separately in the
[December 14 workflow receipt](EMPLOYEE_MODERATION_STAGING_2026-12-14.md) and
[December 15 recovery receipt](EMPLOYEE_RECOVERY_STAGING_2026-12-15.md).
They were not all repeated against the hosted URL in this pass. Member media denial
qualification remains in the [removal receipt](REMOVAL_WORKFLOW_STAGING_2026-12-13.md).

## Assignment-state correction and closeout

DJ-0063 exposed a status-contract mismatch before its final decision: after assignment,
the record showed In progress but the table still showed Pending review. This is not
proof of a realtime failure: its later rejection reached the untouched queue.
`DevelopmentIdeaQueue` maps only the archive's pending/approved/rejected decision
status; `DevelopmentIdeaRecord` additionally considers the authorized owner read.
The queue parser does not carry assignment context, and the retained queue SQL only
adds a stored reference to the editorial page. Do not invent ownership or add
per-row detail requests to conceal this difference.

The owner subsequently approved the bounded employee-only Staging read correction.
The candidate projects `review_state` after the existing authenticated dispatcher
returns its authorized page. A primary-key ownership join is limited to those at
most 50 rows; no owner identities, member contract changes, new grants, per-row
HTTP requests, polling or changed decision filters are added. Final decisions
take precedence over retained ownership. Its exact-definition installer captures
the prior dispatcher and ACL, rehearses in rollback, refuses drift/reinstallation,
and retains the inverse without changing data/history. The UI parser validates
the new state and preserves decision-only compatibility with older endpoints.
The correction passed the full network-disabled moderation closeout database suite,
including actual atomic decision/retry regressions, denied roles/MFA, tied-page
cursors, terminal states and exact retaining rollback. Focused UI/parser tests
passed, including work-area invalidation without remounting. Root type, lint, size
and hygiene gates passed. A transaction-rolled-back rehearsal against the captured
Staging predecessor passed before installation.

Installed only the Staging employee dispatcher projection, MD5
`7b9c336cb69e389e4d7504ee0eb7d948`. Verification matched unchanged other-function
definitions/owners/ACLs and unchanged dispatcher grants; member/business/service
roles remained denied. The private capture retains the predecessor definition,
guarded inverse, rehearsal and installation receipts. No employee runtime, member
function, table data or policy was deployed.

Protected [PR #120](https://github.com/faheygs/doji/pull/120) merged as
`bf5c0241fa96af7af1b9ddafe46e216304cc5a25`. All four exact-head jobs passed on
PR run `49827324054` and main run `49831438924`. Local web qualification passed
124 files / 686 tests; PR web qualification additionally passed 206 browser,
three Staging-adapter and two exact-package tests. Coverage retained all existing
budgets; no exception or branch-protection bypass was used.

[Staging deployment run](https://github.com/faheygs/doji/actions/runs/49835053356)
completed successfully. Hosted `release.json` reported the exact merged SHA and
Staging target. Deployment `efc914ab-e4c2-406a-b6be-42ba7a03170c` replaces
`5752535c-e7f0-4c71-a321-72c63ed20dcb`, retained as its gated rollback predecessor.
Package SHA-256: `ae4e91d0513c8e0634884e8780cd31d321829d5d1756131e6f0368606d1a017b`.

Fresh hosted employee acceptance used DJ-0062, the existing synthetic Android
release-test suggestion. The queue loaded the deployed bundle before the test and
then stayed untouched: no refresh, navigation, filter change or focus-triggered
interaction was used after assignment. Both tabs had connected live updates.
Assign-to-me populated Gavin without saving; Assign committed once. The other
tab's row changed from Pending review to In progress automatically. The record
matched, showed Assignment saved, retained Gavin as owner, recorded Gavin's
assignment at 08:40:38 America/Denver on December 16, and offered only Accept Doji
and Reject Doji. No decision was submitted; the test suggestion remains assigned.
Both tabs' captured error logs were empty. Existing final accepted/rejected rows
remained visible. The duplicate record tab was closed and the queue left open.

The same two UI source changes are present in the running owner Dev checkout;
fresh live acceptance above was hosted, not a claim of renewed localhost login.
Moderation's recorded Staging closeout checks are complete. Other portal sections
and production remain deferred; member behavior and contracts remain unchanged.
