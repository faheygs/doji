# Employee directory and work information — Staging qualification

## Scope and current state

Owner-approved: employee directory, My work information, permissions and automatic
updates in Dev against Staging. No emails, account/access changes, member behavior,
production changes or native builds. Business remains last.

PR #156 merged as `3c50197dd66cf01ba970d864a956714ff868a0e9`. All four exact-head
PR checks passed in run `53210380703`; all four main checks passed in
`53212628054`. Hosted Staging deployment `53214988562` passed package, deployment
and verification. No production deployment or backend reinstall was performed.

The private `employee_people_v1` overlay and narrow employee runtime are installed
and enabled in Staging `ohrcupagdoilkwhecict`. Employee-login Dev enables the
browser flag; hosted Staging now enables the same flag at the verified merged
source. Production stays disabled. Live Gavin-session directory acceptance passed
in both environments. The owner waived the
remaining ordinary-employee browser checks described below; all three synthetic
employees currently have no portal roles.

## Implemented boundaries

- Active professional records only: ID, name, work email, team, title, manager ID
  and manager name. No personal onboarding email, start date, HR receipts or roles.
- Server-derived self read, exact employee read and 20-row keyset search/reporting
  pages. Existing authenticated employee/MFA admission is unchanged.
- Private HR and Access routes keep their existing permission requirements.
- Identifier-only `staff:access:people` updates do not broaden the privileged
  `staff:access:directory` grant. Existing socket, foreground/reconnect handling,
  session-scoped cache and `team` invalidation are reused.
- Standard MUI table/search/pagination and full employee pages; work details link
  to managers/direct reports. Transient failures retain loaded work information;
  denied reads remove it from view and offer explicit read retry.

## Evidence

- Network-disabled database suite passed: safe projection, non-admin access,
  private HR denial, self spoof rejection, MFA, pagination/search, work hints,
  no onboarding hints and retaining rollback. Member functions/grants unchanged.
- 62 focused runtime/resource/permission tests passed. UI regressions cover exact
  work details, bounded pages, links, failure/denial/recovery and event invalidation
  without remounting or adding private channel subscriptions.
- Staging install/rollback rehearsal passed before installation. Existing
  functions/grants, policies and employee identity/access fingerprints unchanged.
- Deployed employee source readback matches candidate SHA-256
  `3da726831426bdc6e9fbcca6c4fb784316e85d81b83d2b2b2e0b84a7ebe2e8aa`.
- Root strict typechecks, lint, source-size and hygiene passed during preparation.
- All 76 offline regression suites and all 799 web tests (160 files, two workers)
  passed. The allowlist test explicitly enables the new gated read; disabled-route
  and private-HR rejection checks remain intact.
- Web typecheck/lint and tooling typecheck passed. Staging artifact size/startup
  checks passed at 161.6 KiB sign-in / 507.5 KiB total. The retained connected
  artifact passed at 173.9 KiB sign-in / 499.7 KiB total after excluding Staging
  directory routes at build time. No byte limits were increased.
- In employee-login Dev, the open directory table received synthetic reviewer A's
  title change from a separate hosted HR tab without refresh/navigation. The open
  work-information detail received its restoration the same way. Search returned
  only the two matching test records; pagination and manager links were checked.
- The open reporting-lines view changed from one direct report to its labelled
  empty state when B's manager was cleared, then back to one after restoring A.
  Neither observer transition required refresh/navigation. A's original title and
  B's original manager were restored and confirmed in Staging.
- My profile displayed Gavin's server-derived work information with professional
  fields only. No real employee work record was changed. A changing value on the
  `self` route is not yet independently live-qualified; the shared detail component
  and event invalidation tests do not substitute for that exact browser check.
- Live bounded database calls denied directory-self/channel and private HR reads
  for all three roleless synthetic employees, and denied missing-MFA reads. The
  seven-field projection and restricted function/table grants were asserted.
  These are installed-contract checks through the operator connection, not a
  fabricated WorkOS session or an ordinary-employee browser login. The operator
  connection refused `SET ROLE`; no grant was added to bypass that restriction.
- Post-test qualification confirmed unchanged existing function/grant, policy and
  employee identity/access fingerprints. No emails, account, member or production
  changes occurred.

## Hosted verification

- The public release identity matched `3c50197`, target Staging, with
  `employeeDirectoryEnabled: true`. Package size remained 161.6 KiB sign-in /
  507.5 KiB total, within unchanged limits. The exact packaged browser suite passed.
- Search returned the two matching synthetic employees. A title change to reviewer
  A appeared in the already-open directory without refresh, retaining its search.
  Restoring `HR test coordinator` updated the open work-detail page automatically.
- Clearing reviewer B's manager changed A's open reporting-lines view from one row
  to `No direct reports`; restoring A brought the row back without refreshing.
  Both synthetic work records were restored to their original values.
- My profile loaded Gavin's server-derived professional work information without
  editing his record. Personal profile saving, onboarding checklist and security
  self-service remain explicitly unconnected; this does not close those features.
- The dedicated test employee's hosted Access page showed all roles unchecked and
  no group memberships after testing. No permissions were granted for this run;
  Gavin, Kedd, credentials and MFA were untouched. No emails were sent.

The verified Pages deployment is `d10d991a-b0d5-4c3b-b9af-b789bb27eff2`; the
retained rollback deployment is `e1251b43-cf7a-4ab3-b5e9-96a45f222613`.
Package hash: `7bd687584c4b49b815847173983c01efc997889ab51de0fa70be578d74a0eaae`.
The workflow's `admin-staging-receipt` records verification stage `complete`.

## Explicitly skipped acceptance

The owner subsequently approved temporary non-admin access for the dedicated
Staging test employee. The existing hosted Access UI saved only `moderator` for
`77155e6b-f110-4b45-9e47-b495b1f3cfff` (previously no roles); no HR/admin, Business,
provider or member access was added. Sign-in then blocked on the missing saved
test credential. The documented credential directory was empty and the documented
shared-employee runtime credential file was absent. WorkOS's test-user menu offered
an email reset, not a direct password change; no password change, MFA reset or email
was performed. The temporary reviewer role was removed through the same hosted
Access UI, which confirmed Saved with every role unchecked. Gavin's Chrome session
and Gavin/Kedd records/access remain untouched.

The owner subsequently attempted a manual password-only reset. The permanent
owner/SYSTEM-only JSON still records confirmation pending; no successful reset or
test sign-in is claimed. A read-only provider check found the original single TOTP
factor unchanged. No reset email was requested and no MFA reset was performed.

The owner explicitly stopped this test and approved moving on. Ordinary-employee
browser/private-HR denial, changing My work data and open-session revocation for
this candidate are therefore skipped, not passed. Hosted Staging confirmed all
test roles unchecked and no group memberships after cancellation. Synthetic work
edits were already restored; Gavin and Kedd remain untouched. The earlier isolated
and installed-contract checks do not substitute for these skipped browser checks.
The hosted checks above do not turn these skipped tests into passing results.
This waiver does not authorize production promotion or establish full parity.

## Retaining rollback

Private evidence is outside Git under
`C:/Users/gfahe/AppData/Local/Doji/staging-backend/2027-01-01-employee-directory`:
preflight/validation/install/verification receipts, rollback runtime, candidate,
retaining SQL and deployed readback. No credentials are committed.

Disable the browser gate, apply `employee_people_v1.rollback.sql`, then restore
the captured employee runtime. Preserve all work, HR, account and receipt data.
The captured pre-directory runtime digest is
`33cfa8f905ebdfb716014f31932c10f4e71e4fc99f8a3d8784d737f6bce33e89`.
