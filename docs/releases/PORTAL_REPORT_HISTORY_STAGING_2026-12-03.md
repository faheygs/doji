# Staging report-history qualification — December 3, 2026

## Scope and installation

Owner approved a gated Staging-only read of existing reports, decisions and appeals
for the reported account. This receipt does not authorize replay or promotion.
Source is in the permanent `portal-development` worktree on reviewed main `e6d3796`
plus retained local redesign changes; source is not yet merge/release qualified.

Installed only in Staging project `ohrcupagdoilkwhecict`, through its authenticated
SQL editor after an identical transactional rehearsal succeeded and rolled back.
No production connection, member-auth change, moderation command, new report,
notification, email, paid resource or build was used for this qualification.

| Source | SHA-256 (source file bytes) |
| --- | --- |
| `supabase/overlays/report_user_history_v1.sql` | `603b07a5531d3034e05c51927ea110f1d178447d6851abe5495bd7c9279499a6` |
| `supabase/overlays/report_user_history_development_v1.sql` | `11845a5e5f9c3c91383cdb95302b6b2ac325c5a0b21efc951059db04d1f620d2` |
| `supabase/overlays/report_user_history_v1.rollback.sql` | `9ea02b561308b03a9f2c2fe674ab20d7855078914cdf8532a530aa65a9885364` |

The two install files were composed into one transaction, with a precondition on
existing public/auth function definitions and grants, then the private gate enabled.
Readback: gate enabled; exactly one new Dev route; both new indexes valid; only the
existing employee role has direct execution. Anonymous, member, service, business,
employee-application and Dev roles cannot directly execute the function.

Existing public/auth function-definition-and-grant fingerprint remained
`8a91666689e062af97f77368613ae8bd`. The new function body matches reviewed source
after LF normalization: MD5 `aee53a4d5c1ccf97a59c13178b89b8e2`. The editor retained
47 CR characters; raw deployed body MD5 is `30a81b7535da3af296fb66a9c7f78ddd`.
This line-ending difference changes no SQL tokens. Counts remained one report,
zero decisions, zero appeals.

## Contract and rollback

`admin_report_user_history_v1(uuid,text,timestamptz,uuid,integer)` derives the subject
from an authorized report, reuses current employee/permission checks and filters
restricted source reports in every category. Limit is 1–20 plus one lookahead;
timestamp/UUID keysets preserve ties. It returns no reporter identities, statements,
decision rationale or private evidence. Existing member/read/write functions are
not replaced. Two lookup indexes support report and appeal pages; decisions reuse
their existing affected-user index.

Retaining rollback: execute only `report_user_history_v1.rollback.sql` under a
separately authorized rollback. It disables admission, removes this exact Dev route
and revokes this new execute grant. Schema, indexes, function and all records remain.
No destructive reverse migration is necessary. The isolated harness exercised it.

## Verification and limits

- Full report-conversation isolated database harness passed in an owned,
  network-disabled Podman database. History checks cover disabled admission,
  permissions/revocation, subject binding, restricted anchor/related rows, tied
  multi-page results, bounds, member denial and retaining rollback. Existing
  conversation, ownership, workspace-scope and readable-reference tests also passed.
- Six focused web suites passed: 37 tests covering assignment, report views,
  history, conversation client/history and session-scoped data behavior.
- Focused strict TypeScript, changed-file ESLint, tooling typecheck, size and
  hygiene checks passed. Whole-web typing remains blocked by pre-existing offline
  preview/model/MUI migration errors; no overall CI or production-readiness claim.
- Live Dev browser: RPT-0009 stays pending/unassigned. Assignment dialog supports
  self-selection and cancellation without a write. History Reports displays the
  real RPT-0009; Decisions/Appeals show their real empty states. Review uses the
  structured reporter/subject/reason/statement summary; Activity uses actual data.
- No artificial decisions, appeals or assignment history were generated to fill
  the page. Populated/failure cases were exercised with isolated synthetic fixtures.
  Hosted employee-runtime rollout and full workflow acceptance remain separate.

## Historical fixtures for owner review

After the read qualification, the owner explicitly requested persisted Staging
history on Test atlas 021 so related cases/decisions/appeals could be inspected in
Dev. `supabase/overlays/report_history_staging_fixture.sql` seeds historical test
data only; it does not execute enforcement or member-appeal commands.

The exact transaction passed a rollback rehearsal, then committed in project
`ohrcupagdoilkwhecict`. It preserves RPT-0009 pending/unassigned and fingerprints
both existing test profiles and the anchor/triage rows before/after. The selected
Staging reviewer is retained as fixture attribution; an explicit fixture-import
audit distinguishes this from an actual historical moderation action.

| Case | Scenario | Decision | Appeal |
| --- | --- | --- | --- |
| RPT-0015 | Personal recommendation reported as spam | No violation | None |
| RPT-0016 | Historical misleading profile image | Removal remains active | Upheld |
| RPT-0018 | Historical image-permission dispute | Removal reversed | Reversed |

All statements/rationales are labelled `[STAGING HISTORY FIXTURE]`. Historical
images are deliberately absent: no media was uploaded, removed or restored.
There are three new reports, three decisions, two appeals, three ownership rows
and three fixture-import audit entries. No account consequences or member notices
were created. Both legacy admin-email inputs were absent; the transaction aborts
if delivery configuration or an admin-email request appears. No trigger, provider
setting, schema, member credential or production resource was changed.

Exact report UUIDs end in `001`, `002`, `003` under
`99340000-0000-4000-8000-000000000`. Decisions end in `101`–`103`; appeals in `202`
and `203` under the same prefix. Server-generated references were not reset or
reused after the rehearsal. These fixtures are retained for owner testing; any
later cleanup must explicitly target this manifest and preserve unrelated records.

Dev readback verified the linked cases and the reversed appeal/decision in the
same case group. This establishes persisted-data presentation, not end-to-end
enforcement, notification or appeal-submission acceptance.

## V2 decision and appeal context

Separately approved Staging-only extension adds recorded complaints, decision
rationales, appeal statements/review reasons, actor names, appeal review timestamps
and exact decision IDs. It does not replace v1, change existing permissions or
alter member contracts. It reuses anchor authorization, keyset bounds and restricted
source filtering, rechecks restricted visibility during enrichment and fails closed
if enrichment cardinality changes. No contact details or private media are returned.

| Source | SHA-256 (source file bytes) |
| --- | --- |
| `supabase/overlays/report_user_history_v2.sql` | `63e049418b01da1fb1f04a4101c1acd23f6689b4817cc5a8a8df526147626e69` |
| `supabase/overlays/report_user_history_development_v2.sql` | `dbef0e34974ce84dbf22702bb2d11a7b9dcb05b5bd2f2c7e3a2b4d233edbfb30` |
| `supabase/overlays/report_user_history_v2.rollback.sql` | `c7bd1d3622cb0bd7dcfb29a34c3231e4d3d8d3ea85ed803caaa7249d5ac1e0e6` |

After the full isolated report-conversation harness passed, the authenticated
Staging SQL editor ran the two install sources in one guarded transaction, enabled
the separate context gate, verified function/grant/data fingerprints and denial
without employee context, then rolled everything back. Independent readback
confirmed v2 absent and the original baseline intact. The identical guarded
transaction was then committed once and independently verified:

- Existing public/auth function bodies and grants, excluding only the new v2
  function, retained fingerprint `fcb494fc71792b0a0f40c1637576b3fc`.
- Ordered report/decision/appeal row fingerprint remained
  `7718278a1ae789642d92281fa97b94ed`: four reports, three decisions, two appeals.
- V1 and context gates enabled; exactly one v2 Dev route. Normalized v2 body MD5
  `ccedd58ea0af4844af0595299a788e0e` matches reviewed source. Only the existing
  employee role receives direct execution; member/business/service/Dev roles do not.
- Isolated tests passed for attribution, rationale, exact links, dates, bounds,
  restricted sources, disabled/revoked access, missing actors, unchanged existing
  functions/grants and retaining rollback. Earlier fixture assertions incorrectly
  assumed the first page contained only this fixture; final tests traverse all
  bounded pages and independently verify the fixture set without that assumption.
- Five focused web suites passed, 41 tests. Focused strict TypeScript, tooling
  typecheck, changed-file ESLint, size and hygiene checks passed. Existing wider
  offline-preview typing limitations remain; this is not full CI qualification.
- The actual Dev session displayed all three persisted cases with recorded people,
  reasons and distinct submission/review timestamps. Appeals nest under exact
  decisions. MUI disclosure keyboard behavior was verified. RPT-0009 remains
  pending/unassigned; no moderation command was exercised.

The pre-existing synthetic upheld/reversed cases store identical decision and
appeal-review explanations, including retrospective wording in the original
decision field. V2 faithfully exposes those stored values; this read installation
does not correct or invent historical rationale. The separately authorized
fixture-only correction is recorded below.

Retaining rollback is `report_user_history_v2.rollback.sql`: disable its gate,
remove only its Dev route, revoke its employee execute grant. V1, the new function
and all records remain. The context UI then shows unavailable rather than silently
falling back to incomplete rationale. No production, hosted portal deployment,
member auth, notification provider, paid resource or native build was changed.

## Synthetic reason correction

Owner explicitly authorized correcting the two Staging test cases without
production changes. `supabase/overlays/report_history_fixture_reasons.sql`
(SHA-256 `e8f84c1d8508ce1c79698c4d4f7291a325c64650c8e316f7ba5ff38a0a33e008`)
updates only decision rationale and appeal review reason for RPT-0016/APL-0017
and RPT-0018/APL-0019. These remain labelled synthetic scenarios, not claims that
real evidence was received or enforcement was performed.

- RPT-0016 separates the initial misleading-branding finding from the appeal's
  failure to establish affiliation or permission; the decision remains upheld.
- RPT-0018 separates the initial lack of consent evidence from permission supplied
  on appeal; the decision remains reversed.
- Live trigger inspection confirmed these reason-only updates do not perform
  enforcement or send member notices. Existing staff invalidation remains active.
- A Staging transaction exercised correction, identical replay and the retaining
  inverse, verified the original complete report/decision/appeal fingerprint, and
  rolled back. Assertions preserved all other decision/appeal fields, profiles,
  reports and assignments, with no notices or account consequences.
- The correction was then committed once. Independent readback returned two
  corrected cases, distinct decision/appeal reasons, and exactly two correction
  audits retaining previous/new text. Historical actors, dates and outcomes stayed
  unchanged. The source defaults to rollback; its local restore switch supplies
  the guarded retaining inverse if separately authorized.
- Dev displayed both persisted corrected cases in RPT-0009's Related cases tab,
  with their original actor/date attribution. RPT-0009 remains pending/unassigned.
  This verifies fixture presentation, not end-to-end appeal-command acceptance.

No schema, permission, member-auth, production, delivery or build changes.
