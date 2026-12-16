# Removal-request triage alignment — Dev / Staging

Local UI qualification only; no production changes or backend installation in
this pass. Source is the permanent `portal-development` worktree. Existing
Staging reads, evidence authorization, command receipts and realtime remain the
backend boundary. This is not hosted parity or production readiness.

## Connected presentation

- Reuses the report review/content component with the original removal complaint,
  requester identity and relationship. Contact/signature are in Submission details.
- Retained content stays mounted while Related cases and Activity are toggled.
  Related cases use the existing bounded, authorized reported-account history.
- Linked reports open the redesigned report record; Back returns to the exact
  removal request. Failed evidence reads are errors, never proof of removal.
- Deadline, requester replies, access verification and NCII identical-copy review
  remain separate from report decisions. Recording verification does not itself
  remove content. Closing without removal shows the response, not unperformed
  removal checks. Action dialogs highlight their own invalid fields.

## Live synthetic acceptance

Chrome at `http://127.0.0.1:4313` showed `DEV · STAGING` and connected realtime.

- SAFE-0048 (`99450000-0000-4000-8000-000000000101`): empty assignment rejected;
  self-fill did not save until Assign. Start review, close without removal and
  documented reopen updated status without page refresh. Original complaint,
  owner and deadline were preserved; Activity named Gavin and retained each
  reason/time. Final state is reviewing, assigned to Gavin. No content removed.
- SAFE-0052 (`9367ce51-8d9b-4fe3-8d96-fae9fd019cb8`): actual Staging retained Doji
  mark image, original complaint and two existing reply exchanges displayed.
  Related cases returned its authorized empty state; Activity showed named
  requests and reply/resume events. The photo remained visible through toggles.
  Linked RPT-0053 opened the redesigned report and Back returned to SAFE-0052.

Regression coverage includes retained-media mount stability, denied reads,
closed-state copy, action permissions/validation, requester reply, report and
destination regressions. The submitted-Doji destination fixture was corrected to
its already-installed all-status editorial read rather than the retired inbox
read; no submitted-Doji runtime change was made in this pass.
Final checks: 76 tests in nine web suites, web strict TypeScript, targeted ESLint,
source-size, repository hygiene/document links and diff whitespace all passed.
No merge, cloud build or hosted deployment was performed.

## Remaining gates

The existing removal command permits self-assignment only, requires a separate
Start review after assignment, and blocks all actions while awaiting a reply.
Reason-required reassignment and documented urgent escalation require separately
approved Staging backend qualification; they are not presented as working actions.
No new requester reply or verified content-removal cycle was performed in this
pass. Previous reply acceptance is recorded in current state; it does not prove
these missing backend paths. No email, push, member-auth or production change.

Local UI rollback is scoped reversal of the removal presentation/routing changes;
it requires no SQL rollback and must retain Staging audit/evidence history.
