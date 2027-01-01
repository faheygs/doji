# HR foundation — Staging qualification

## Scope and state

Owner-approved January 1, 2027: HR onboarding preparation, employee work records
and reporting lines in employee-login Dev against Staging. No emails, account
provisioning, access activation, member-app or production changes. Source branch
`codex/hr-staging-foundation` starts from reviewed main `ea696b8` (PR #153).
Dev and hosted Staging qualification are complete for this scope. Production
promotion remains separately gated.

The private `employee_hr_v1` overlay and narrowly packaged `employee-portal-v2`
addition are installed and enabled in Staging project `ohrcupagdoilkwhecict`.
Dev and the hosted Staging Pages package enable `employeeHrEnabled`. The retained
production entry excludes HR routes/screens and keeps the feature disabled.
Existing `admin.manage`/MFA authorization is reused; no employee grants changed.
Ready for setup remains a preparation status, not a provisioning command.

## Verified boundaries

- Network-disabled database checks: bounded search/pages, work edits, reporting
  cycles, required onboarding data, stale revisions, identical retry, ID-only
  events, permission denial and evidence-retaining rollback.
- Staging installation and rollback rehearsal completed before installation.
  Fingerprints of existing functions/grants, policies and employee rows stayed
  unchanged; the new private tables have no direct API grants.
- Runtime package changed only the HR contract, employee adapter, restricted SQL,
  runtime and Staging entry. Downloaded deployed source matches candidate SHA-256
  `33cfa8f905ebdfb716014f31932c10f4e71e4fc99f8a3d8784d737f6bce33e89`.
- Web regression cases cover direct saves, required fields, uncertain identical
  retry, stale edits, cache-preserving read failure/recovery, permission removal
  and mounted-table invalidation. Live browser acceptance is recorded below.
- Local checks: 786 web tests and 30 employee runtime tests passed, plus root/web
  strict types and lint, source-size and hygiene checks. The emitted Staging
  artifact passed initialization and unchanged budgets: 161.6 KiB sign-in,
  506.9 KiB total. PR #153's four post-merge main jobs also passed.

## Live Dev acceptance

Verified through actual employee login with two open Dev tabs, without refreshing
the observing tab:

- Synthetic reviewer A's work details updated the employee table automatically.
- Synthetic reviewer B was assigned to A; A's open direct-reports view updated.
  Attempting A → B was rejected as a reporting loop, with no persisted change.
- Created `HR-0001` (`55fa370a-679a-42da-9a11-fb0a8decc6a1`) using synthetic
  contact details and the MUI date picker. Creation and Ready for setup updated
  the other table automatically. Clearing the owner disabled Save.
- A second-tab edit preserved the first tab's unsaved draft, blocked stale Save
  and offered Load latest, which restored the saved version.
- Reassignment to reviewer A and cancellation removed the record from Gavin's
  open My work view; Onboarding retained the cancelled record. Restored owner
  Gavin and Ready for setup, with the other table updating automatically.
- Post-test backend verification confirmed existing functions/grants, policies
  and employee identity/access rows remain unchanged. Gavin and Kedd's employee
  records/access were untouched; assigning an onboarding owner grants no access.

The test record remains available for owner review. Synthetic A/B work details
and their reporting relationship are retained as test inputs.

## Protected checks and hosted acceptance

- [PR #154](https://github.com/faheygs/doji/pull/154) merged as
  `4fc09a7a9c192819f88869744d3534cd30098251`. All four exact-head PR jobs
  ([53182028483](https://github.com/faheygs/doji/actions/runs/53182028483)) and
  main jobs ([53184186182](https://github.com/faheygs/doji/actions/runs/53184186182))
  passed, preserving all 17 independent coverage budgets. GitGuardian passed.
- The final exact Staging package passed 17 isolated browser checks and emitted
  initialization: 161.5 KiB sign-in / 506.8 KiB total. Retained connected output
  passed at 173.9 KiB sign-in / 499.7 KiB total with the original core/total limits.
  Unused HR schemas/routes were excluded without weakening server validation.
- [Staging deployment 53186640660](https://github.com/faheygs/doji/actions/runs/53186640660)
  passed on its inspected retry. The first upload succeeded but its immediate
  release-identity probe failed; subsequent release/assets/configuration/session
  checks matched the exact package before retry. Both receipts are retained.
  Verified deployment: `e1251b43-cf7a-4ab3-b5e9-96a45f222613`.
  Package SHA-256: `1916697c656ef9819f97640796c0ae05c32b56217e82a6dd16b812eae447629c`.
- Through actual hosted employee login, HR-0001 changed from Ready for setup to
  Preparing with a new title, then back; the other open table updated without
  refresh. Clearing its owner disabled Save; Reset restored the saved owner.
- Synthetic A's job-title change updated the open employee table automatically.
  A competing saved revision preserved the other tab's draft, disabled stale Save
  and offered Load latest; loading it restored the baseline title.
- Clearing B's manager made A's open reporting-line view show No direct reports;
  restoring B → A made B reappear without refreshing. A → B was rejected with a
  reporting-loop error and no persisted change. Reset cleared the rejected draft.
- Final state: HR-0001 remains Ready for setup with its original title/owner;
  A/B titles and B → A are restored. The hosted record was visually inspected and
  left open for owner review. No new identities or grants were created.
- Post-test read-only verification again confirmed unchanged existing functions,
  grants, policies and employee identity/access rows. Production's last deployment
  remains run `41750188315` at `9bf78fe16ef5ed8b30233a9b27675bcde5c6341c`.
  No email, account provisioning, access activation, member changes or native builds.

This qualifies the scoped HR preparation/work-record surface in hosted Staging,
not automated onboarding or a production release. Employee experience is next;
Business remains last.

## Recovery and retained evidence

Private evidence is under the existing local Doji Staging backend location,
`2027-01-01-hr`: preflight/validated/installed/verification receipts, the prior
runtime, exact candidate and deployed readback, plus both hosted deployment receipts.
No credentials are committed. Pages rollback is the pre-HR healthy deployment
`5bd24157-f59f-461b-8985-6d489eedf898`, not the identical first-attempt HR upload.
The retaining SQL rollback disables HR and revokes its bridge execution. Restore
the captured prior employee runtime, then disable the Dev flag. Preserve all HR
rows and audit receipts. The prior runtime digest is
`33883921734daa70149db3182802a6d3c73d85b4aabfd122256d868271f759c0`.
