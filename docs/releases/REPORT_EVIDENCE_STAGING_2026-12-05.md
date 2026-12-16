# Report-intake evidence preservation — Staging qualification

Status: **installed in Staging; requested deletion and appeal photo-retention
checks passed with controlled capture/presentation enabled**. Broader hosted
release qualification remains incomplete. Production is unchanged.

## Installed and observed

The owner approved the separate Staging cleanup/account-deletion boundary.
The two SQL overlays below were installed with their recorded hashes. A separate
fixed-Staging package deployed `run-data-maintenance` v49 and `delete-account` v1;
both were ACTIVE on readback. `MODERATION_MEDIA_CLEANUP_ENABLED=true`, and private
settings `capture_enabled`/`presentation_enabled` are true for qualification.
No production runtime, database, storage or flag changed.

Preflight verified private `post-media`/`moderation-evidence`, no in-flight media
reservations, pending media deletions or account-cleanup backlog. Staging email
was disabled. Staging push was already enabled; the disposable test identities
have no endpoints or friendships and no delivery test was requested.

Actual hosted fixture: report **RPT-0028**, report
`b2714ad1-b771-41ff-a4c0-f32a5e955b77`, appeal
`f3e056c8-4775-4761-b4dc-f39e29f85f48`. A harmless Doji-mark JPEG was uploaded through
the member Storage API; normal report and appeal RPCs created the records.
No real member was deleted or reported.

Verified:

- The Dev reviewer assigned and removed the synthetic reported content using the
  existing audited decision UI; its photo remained visible.
- The actual member appeal entered pending. Deleting only the exact synthetic
  post through SQL (not the member UI) triggered the existing deletion lifecycle.
  The mounted Dev record reconciled to “Deleted · review copy retained.”
- Cleanup claims refused the exact held path; member Storage reads were denied.
  The fixture's initially uncommitted upload intent was corrected to the normal
  completed-upload state before the privacy assertion.
- The real Staging `delete-account` endpoint returned success for the disposable
  subject. Auth identity and post are absent; the appeal is
  `closed_account_deleted`, while report, decision and evidence hold remain.
- The unchanged maintenance cleanup core ran against hosted Staging Storage for
  that exact deleted account. It deferred the held file and the real finish RPC
  scheduled retry/released its lease. This is not an authenticated HTTP invocation
  of the full maintenance Edge handler. Local Deno-import compatibility failures
  occurred before cleanup; the same synthetic lease was then completed.
- Service integrity checks after post/account deletion matched the original
  SHA-256 `61e99794557804f901033c5cbe768595a231d26d799b36c6182570503143f669`.
  This does not substitute for a fresh employee-authorized image fetch.

The redesigned Dev workspace now routes appeal records to the existing connected,
permission-checked appeal reader/actions; it previously reached an unsupported
generic record. Three route/permission regressions were added (20 focused tests
passed including the connected/mock boundary suite).

Final focused verification: 45 web tests passed across destination/access,
connected/mock boundary, moderation projection and protected evidence; web and
tooling TypeScript, changed-file ESLint, source-size and diff-whitespace checks
passed. The offline database suite also passed a new account-deletion regression
proving fresh authorized report/appeal reads retain the exact image reference after
the pending appeal becomes `closed_account_deleted`. Offline assurance remains
distinct from the hosted checks recorded below.

Fresh browser recovery succeeded through normal Back navigation without weakening
the localhost guard. RPT-0028 and its account-deleted appeal both successfully
reauthorized and displayed the retained photo after deletion. The appeal adapter
now labels intake evidence separately from current content/decision-time archives
and shows the preserved complaint instead of mutable decision notes.

A separate real Staging fixture, RPT-0030 (`dee62e27-0588-4ba6-a6cb-9855dd89a6cb`),
was assigned/decided through the portal; the member appealed using its normal RPC,
then the exact original post was deleted. Appeal
`b358422f-06fa-4da1-9fcc-18558bf98938` was claimed and **upheld** through the real
review command. The existing original-reviewer super-admin exception was explicitly
acknowledged and audited; no permissions were added. Fresh protected-image access
passed afterward, and the byte hash remained unchanged.

A second appeal fixture, RPT-0031 (`c6328850-49e0-402b-8270-e7a4e5f3d4ae`), followed
the same normal report/decision/appeal flow before exact synthetic post deletion.
Appeal `58bc2256-c1d4-4fa2-bf26-f79bf23a7ee5` was **reversed** through the portal,
using the same explicitly audited original-reviewer exception. Readback confirmed
both appeal and decision reversed, the original post still absent and its evidence
hold intact. A fresh authorized preview displayed the photo after completion;
the original SHA-256 still matched. Reversal did not recreate the deleted post.
Private browser screenshots retain proof for both completed appeal outcomes.

Remaining: full maintenance HTTP/wakeup; live permission revocation and concurrency
acceptance. The archive worker itself remains a separate
qualification: pending decision archives are not presented as completed copies.
Do not claim complete hosted parity.

Cleanup package handler SHA-256:

- Maintenance: `ff44935d67db4ddc53cc83418bb0eaa7b85a005e7f052b5fe8df5305751b19f0`
- Account deletion: `a3c0e9a43476373c5d3bee2d4e4ae2c389ba42023013172a0a25013c5dd6de80`
- Fixed-Staging wrapper: `2ba99c3808e88f84af8cef9a57903024665618692fa4c829aeac4383d5b6905f`

## Verified gap

The live report read follows `reports.post_id` to the current post. Event
activation purges older posts; deletion clears that reference and queues the
original media for cleanup. The decision-media ledger does not capture evidence
at report intake. RPT-0027's original post is already absent; this change cannot
reconstruct a lost photo or claim today's content is the reported version.

## Candidate and boundaries

- `report_evidence_preservation_v1.sql`: disabled intake snapshots for post,
  comment and poll-response reports, exact private post-media identities, indexed
  retention holds, existing guarded-cleanup and overwrite fences. Missing media
  is recorded as a gap, never substituted with another version or public URL.
- `report_evidence_reads_v1.sql`: existing authorized report/appeal projections
  return the intake version; employee Storage authorization is still required.
  A matching verified decision archive can supply the same media after the
  media coordinator moves it. Restricted associations take precedence.
- Dev uses the existing MUI review layout and labels preserved evidence and the
  original post's availability separately. It does not restore deleted posts.
- No profile-photo capture is introduced: the avatar bucket has different public
  visibility and requires separately qualified private-copy handling.

Installation defaults admission/presentation to disabled; qualification explicitly
enabled them in Staging. This is not hosted parity or production release approval.
Member authentication/session contracts and production are untouched.

## Broader Staging release gates

1. Verify project `ohrcupagdoilkwhecict`, exact schema baselines, private post-media,
   no in-flight cleanup reservations, and isolated synthetic test identities.
2. Qualify **both** shared cleanup callers (`run-data-maintenance`, `delete-account`)
   with `MODERATION_MEDIA_CLEANUP_ENABLED=true`. The flag was absent at read-only
   preflight. The legacy direct-delete path cannot protect these holds. A separate
   owner approval for this shared Staging boundary was subsequently granted.
3. Install only the reviewed additive SQL after isolated tests. Existing reports
   are not backfilled or mislabeled as original snapshots.
4. With a fresh harmless synthetic image, test actual Storage bytes and signed
   reviewer reads before/after post deletion, event cleanup, account cleanup,
   decision, appeal, permission revocation and retaining rollback. Local metadata
   tests do not prove Storage/API behavior or complete hosted workflows.
5. Test malformed/missing media, conflicting cleanup claims, version replacement,
   duplicate restricted associations and failed/ambiguous Storage responses.
6. Keep admission/presentation limited to controlled Staging qualification until
   the complete lifecycle is qualified. Confirm existing ID-only report
   invalidations and foreground reconciliation update the authorized record
   without retaining stale session data.

## Retention and rollback

There is no automatic evidence expiry or release-on-closure. The owner has not yet
selected a post-appeal retention period; special/legal retention is a separate
policy. Do not silently choose indefinite retention as a final product policy.

`report_evidence_preservation_v1.rollback.sql` disables admission/presentation but
retains snapshots, exact identities and cleanup/overwrite fences. Do **not**
disable guarded cleanup or roll shared handlers back to direct deletion while
holds exist. No cascading report purge is permitted to discard evidence.

## Validation

The focused `node scripts/test-report-evidence-database.mts` passed with the final
SQL. The shared assertions in `scripts/database/report-evidence.mts` also run in
the larger report-conversation suite. They cover capture, later edits, post/FK
deletion, source-version mismatch, cleanup exclusion, member read denial after
deletion, pending/upheld/reversed appeal reads, restricted access, closure and
retaining rollback. Storage rows are synthetic local metadata, not uploaded bytes.

Thirty focused portal tests passed across moderation-record, ReportReview and
ProtectedEvidence. Web and tooling TypeScript, changed-file ESLint, source-size
and diff-whitespace checks passed. The existing offline cleanup helper passed its
15 fence/ambiguous-response checks. This is not full CI or an end-to-end hosted
cleanup/appeal command test.

The Staging rehearsal created the candidate objects and patched the exact guarded
functions inside one transaction, then rolled everything back. Final readback
confirmed the candidate schema was absent. No capture, report writes, bucket
changes, messages or runtime deployments occurred.

Qualified source SHA-256:

- Preservation SQL: `4971c569da3f9b11e4b9092fe0ba16c7bedd78ef9dc4931c77147e9650a6be0c`
- Read SQL: `86ca069e0824ceeb600a9d9170a5d416e75d8ec9d63276164e4124edbe25afdf`
- Rollback-only rehearsal: `848b3040fc8d5b7acb6637a19f27b481f4f0c2fc92ce132223ca8a6b119b900c`

The earlier rehearsal above did not install anything. The subsequent authorized
installation and partial hosted acceptance are recorded at the top of this file;
remaining gates there still block a full completion claim.
