# HR foundation — Staging qualification

## Scope and state

Owner-approved January 1, 2027: HR onboarding preparation, employee work records
and reporting lines in employee-login Dev against Staging. No emails, account
provisioning, access activation, member-app or production changes. Source branch
`codex/hr-staging-foundation` starts from reviewed main `ea696b8` (PR #153).
Dev qualification is complete for this scope, not hosted or production release approval.

The private `employee_hr_v1` overlay and narrowly packaged `employee-portal-v2`
addition are installed and enabled in Staging project `ohrcupagdoilkwhecict`.
Dev enables `employeeHrEnabled`. The candidate also enables that flag only in
the Staging Pages package; hosted deployment and acceptance remain pending.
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
and their reporting relationship are retained as test inputs. Full exact-head PR
gates and hosted packaging/acceptance remain separate; do not claim hosted parity
or production release readiness.

## Recovery and retained evidence

Private evidence is under the existing local Doji Staging backend location,
`2027-01-01-hr`: preflight/validated/installed/verification receipts, the prior
runtime, exact candidate and deployed readback. No credentials are committed.
The retaining SQL rollback disables HR and revokes its bridge execution. Restore
the captured prior employee runtime, then disable the Dev flag. Preserve all HR
rows and audit receipts. The prior runtime digest is
`33883921734daa70149db3182802a6d3c73d85b4aabfd122256d868271f759c0`.
