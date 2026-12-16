# Removal ownership and urgent escalation — Staging

Owner approved Staging reassignment, urgent escalation and end-to-end qualification.
Only project `ohrcupagdoilkwhecict` was targeted. No production, member-auth,
mobile, cloud build, hosted portal deployment, email or push change was made.
Source remains in the permanent `portal-development` checkout; this is not a merge
or production-readiness receipt.

## Installed boundary

`safety_removal_ownership_v1.sql` adds a default-off private gate, bounded authorized
eligible-owner read, ownership history fields and a workflow-escalation timestamp.
Its fingerprint-checked command extension handles only assignment and escalation;
other existing actions retain their contracts. The separate development overlay
adds the exact read route. The gate was enabled only after isolated qualification.
Pre/post installation fingerprints confirmed unchanged member function definitions,
owners and grants; case/history counts were unchanged by installation.

- Current owner or authorized administrator can reassign to an eligible active
  employee. An assigned record cannot become unassigned. Reassignment requires a
  recorded reason and retains conversation, complaint, evidence and deadline.
- Urgent escalation is current-owner-only and once per request. It records a
  reason, raises priority and leaves owner, queue, deadline and workflow state intact.
  While waiting, ordinary actions remain blocked; a reply resumes review.
- Exact command retries return their receipt. Changed payloads, stale revisions,
  concurrent competing writes, ineligible reviewers and unauthorized actions fail.
- No additional channel or polling: existing case events invalidate authorized
  `work` and `safety` queries, including assignment choices.

## Live Dev acceptance

Chrome used `http://127.0.0.1:4313`, Gavin's existing Staging persona and actual
Staging data. New synthetic SAFE-0066 (`55227f8a-38b4-4bd6-959f-3c732f63cbaf`)
references the previously preserved harmless Doji-mark photo from SAFE-0052.
No real allegation was created. The original photo is deleted; its held review copy
remains available.

Verified in the browser:

1. Empty assignment shows a field error. Assign to me fills without writing; Assign saves.
2. Start review enables the appropriate actions. Reassigning to Kedd requires only
   a reason, saves Kedd, and removes ordinary review actions from the previous owner.
   Reassigning back to Gavin records a separate named, timed reason.
3. Request information changes the state to Information needed. Only urgent
   escalation remains available. Escalation retains Gavin, deadline and waiting state.
4. Two actual receipt-bound requester RPC replies returned the open page to In
   progress and updated conversation, activity and actions without navigation or
   refresh. The first early observation preceded delivery; the outbox confirmed
   publication without errors. The repeat was already visible at the next browser
   check, with two exchanges retained. No realtime patch was needed.
5. Unverified completion was rejected. Close without removal and documented reopen
   succeeded. The photo, owner, escalation and deadline remained unchanged.
6. Standard/restricted queue views both load authorized removal-only cursor pages.
   The former restricted-only wiring had hidden standard cases. No client-side
   page filtering, extra background fanout or new backend read was added.

Final SAFE-0066: reviewing, assigned to Gavin, urgent escalation retained, revision
12, two replies and twelve history entries. Deadline and linked report unchanged;
zero safety alerts. Retained for owner testing.

## Positive removal completion

The owner then authorized creating harmless test content without another manual
setup step. A transaction-rehearsed fixture used two existing synthetic demo accounts
with no accepted friendships or active push destinations. It created a friends-only
demo text post, RPT-0069 and SAFE-0070 (`99540000-0000-4000-8000-000000000004`).
No real allegation, active challenge change or media upload was involved. Fixture
creation verified unchanged account/economy state and no external safety alert.

Chrome qualification used the normal portal commands, not direct status updates:

1. Assign SAFE-0070 to Gavin and start review; open its linked RPT-0069.
2. Assign the linked report and remove the harmless notebook-description post with
   an explicit synthetic-test rationale, Other policy and level-1 severity.
3. Verify the report becomes actioned and the post becomes removed. The author's
   existing `can_view_full_post` check changed from true to false. An authenticated
   read under that synthetic author's identity returned zero post rows.
4. Return to the removal request. The removed content, preserved snapshot and
   recorded decision appeared without a browser refresh. Record completed removal
   with the observed access-verification details and requester response.
5. Confirm Completed · removal verified, disabled ownership, only Reopen request
   available, absence from Open and presence in Completed. Leave SAFE-0070 open.

Final read-only evidence confirms revision 4, state removed, the same Gavin owner
and original deadline, four named/timed history entries, an active appeal-eligible
removal decision, unchanged original complaint and retained text snapshot. The
accounts' XP, sparks and ban state remained unchanged; zero external safety alerts.
This closes the positive text-content removal/completion gap below. The separate
SAFE-0066 test covers replies, urgent escalation, reassignment and preserved photo.

## Fresh photo removal — initial blocked result

The owner separately requested actual photo access-revocation acceptance. A new
harmless Doji-mark JPEG was uploaded through the member Storage API using an
existing synthetic evidence account with no friends or active push endpoints.
SAFE-0074 (`99550000-0000-4000-8000-000000000004`) links RPT-0073. No new identity,
password change, legal consent, real-member content or notification delivery was
introduced. The initial baseline demo-account magic-link lookup failed; the test
used the existing synthetic Auth account instead. The bucket rejected PNG without
creating an object; the reservation was corrected to the app's JPEG contract.

Normal Dev assignment, review and report removal succeeded. Live before/after
checks, using actual HTTP image bytes rather than metadata alone, found:

| Check | Before removal | After removal |
| --- | --- | --- |
| Author's post authorization | Allowed | Denied |
| New member signed URL | HTTP 200 | HTTP 400, denied |
| Fresh authenticated image request | Available | HTTP 400, denied |
| Previously fetched authenticated image URL | HTTP 200 | HTTP 200, cached bytes still served |
| Same member signed URL issued before removal | HTTP 200 | HTTP 200, same bytes still served |
| Fresh authorized reviewer signing/download | HTTP 200 | HTTP 200, exact hash retained |

The existing member URL was still inside its normal 900-second lifetime during
the after checks. SHA-256 matched
`61e99794557804f901033c5cbe768595a231d26d799b36c6182570503143f669`.
The Dev photo also loaded at its actual 256×256 size after removal.

Confirmed blocker: `moderation_media_delivery_config.enabled=false`; exact job
`b54ac863-45d0-4e91-8129-4a54d688fdc6` remains pending with zero attempts, no
archive proof or revocation timestamp. Three earlier jobs were already pending.
No worker, wakeup, deployment or shared setting was enabled during this test.
This is why a logical post-removal decision is not photo access revocation.

The negative completed-removal attempt supplied the observed failure explicitly;
the backend rejected it. Readback confirms SAFE-0074 remains reviewing at revision
3 with Gavin, its original deadline and evidence hold intact. The portal's generic
rejection does not yet explain this specific media blocker. The synthetic test
session was signed out and its local bearer file removed; the case remains open
in Dev. Private SQL/HTTP-result evidence is retained in
`doji-removal-photo-20261213` outside Git. Worker qualification/activation requires
separate approval, review of pending jobs and an evidence-retaining rollback;
do not drain unrelated jobs or bypass the closure guard to make this pass.

## Staging worker activation and photo access

The owner subsequently approved reviewing the backlog and enabling the worker in
Staging only. Four pending jobs were inspected before activation: three harmless
photo removals (including SAFE-0074) and one reversed synthetic decision. All files
were 3,852-byte JPEGs from the prior authorized evidence tests; no real member
content or unrelated queued work was admitted.

Staging had no deployed dispatcher, dispatch credential or recovery schedule.
`scripts/build-staging-moderation-media.mts` packages the existing worker alone,
with exact Staging URL and outbound-origin guards. The disabled deployment was
verified before installing a new Staging-only Edge/Vault credential. Unauthorized
POST and authenticated wrong-method checks reject without claiming work.
The reviewed activation overlay enables transactional wakeup and the same bounded
five-minute recovery pattern as the maintained media system; it adds no member
polling, challenge job, notification sender or paid service. Archive-before-delete,
exact identity/hash, two-lease capacity, bounded retries and delayed old-URL checks
remain the existing implementation. No database function or member grant changed.

Qualification passed 24 offline byte/removal/restoration scenarios, 28 dispatcher/
access-probe scenarios, the ledger regression and 78 database integration assertions
including permission, appeal, cleanup and definition rollback checks. The initial
focused runner omitted its parent harness's synthetic employee; the corrected
runner passed in a fresh network-disabled database. Artifact isolation and strict
tooling typecheck passed. Activation followed by disabling rollback was rehearsed
transactionally in Staging, retaining all jobs and rolling back queued HTTP work.

Automatic dispatch copied and hash-verified all three removal photos into private
`moderation-evidence`, then deleted their member-facing originals through Storage.
The reversed case verified its untouched held source without recreating its deleted
post. Real authenticated HTTP acceptance for SAFE-0074 found:

- New member signing and authenticated downloads, including a fresh URL, denied.
- The worker's pre-deletion URL, still valid for almost 24 hours, returned
  `NoSuchKey`, not an expired-token error. No cache-busting was used for that probe.
- The synthetic member cannot download the private archive.
- A fresh authorized reviewer read/sign/download returns HTTP 200 with the original
  SHA-256 and 3,852 bytes. Chrome also displays the retained 256×256 photo.
- Authorized report **and appeal** reads for account-deleted, upheld and reversed
  historical fixtures return the original matching bytes after processing.

At the first access check the ledger was correctly still `origin_removed` pending
its independent delayed verification. The scheduled recovery then completed all
three removals as `revoked` at 01:45:02–04 UTC on December 14 (December 13 Mountain),
with no failures; the reversed job completed as `restored` without recreating its
deleted post. A fresh HTTP check at 03:22 UTC again denied member access and the
unexpired probe while returning the exact original bytes to the reviewer.
After restarting the local Dev server, a fresh Gavin session reopened SAFE-0074:
live updates connected, the original was labelled deleted with its review copy
retained, and the reviewer image loaded at 256×256. Access verification was not
yet recorded. Closure remained separately blocked even after
photo access is denied: the original post has been cleaned up, and
`report_media_revocation_complete_v1` requires that live post row to derive slots.
The separately approved correction below uses preserved target/slot evidence;
the original post was not recreated and the guard was not bypassed.

Rollback disables database delivery and its exact recovery job, then sets
`MODERATION_MEDIA_ENABLED=false` in Staging. Keep all private archives, intake
holds, job/decision identities and visibility fences. Already removed originals
are recoverable only through the existing authorized restoration workflow; disabling
the worker does not republish them. Private artifact/SQL/HTTP evidence is retained
outside Git in `doji-removal-photo-20261213`. No production setting, function,
database, build, email or push delivery was changed.

## Preserved-evidence completion

The owner approved and Staging installed `report_evidence_completion_v1.sql` after
isolated qualification and a transactional live install/inverse rehearsal. Both
the media-completion predicate and removal command had required the deleted live
post. The correction retains existing live-target behavior and permits a missing
post only with a matching intake snapshot, complete captured slot set, active
removal decision, exact decision/asset links, verified private archive identity,
revoked/restricted jobs and absent member-facing originals. Missing proof, identity
mismatch, extra/missing slots, pending revocation or restoration still block closure.
No new read permission, member command, worker change or evidence release is added.

The network-disabled evidence suite passed preservation/appeal regressions plus
the new proof negatives, owner/permission checks, waiting-state guard, required
verification notes, atomic history, identical retry, changed/stale retry rejection
and evidence-retaining inverse. Strict tooling typecheck, targeted ESLint and
source-size checks passed. The live rehearsal restored original definitions and
verified unchanged case/history/evidence and function/ACL fingerprints before
rolling back. Installed definitions subsequently matched the captured hashes.

Dev Chrome completed SAFE-0074 using the normal action dialog on December 13 at
8:49 PM Mountain. Without refresh it showed Completed · removal verified, retained
Gavin as owner, disabled ownership, offered only Reopen request, and added one
named/timed Removal verified event with the reason and requester response. The
photo remained visibly loaded at 256×256. Final readback: revision 4, state removed,
four history events (one completion), original deadline, snapshot and asset retained.

Fresh post-completion HTTP checks at 8:50 PM Mountain independently confirmed zero
member post rows, denied member signing/source/archive access and `NoSuchKey` for
the still-unexpired pre-deletion URL. Fresh authorized reviewer signing/download
returned HTTP 200, 3,852 bytes and the original SHA-256. This verifies storage
access rather than relying only on database metadata or a previously loaded image.

The paired inverse restores the two original function definitions only; it does
not delete completed cases, audit/history, receipts, archived photos or holds.
Private SQL/results and redacted HTTP acceptance remain in
`doji-removal-photo-20261213` outside Git. Disposable runners were removed.

## Verification and limits

The network-disabled database test passed authorization, simultaneous assignment
transactions, exact/changed retries, stale versions, waiting-state safeguards,
requester reply, closure, unchanged member contracts and retaining rollback.
The existing removal-conversation database regression also passed. Targeted web
acceptance: 69 tests across eight suites. Full root/web TypeScript and ESLint,
source-size, repository hygiene/document links and diff whitespace checks passed.
Coverage budgets and merge CI were not run; no merge is claimed.

This pass exercised the actual receipt-bound reply command, not a fresh public
Turnstile submission; that public route's prior qualification remains in the
December 5 workflow record. Positive text removal and access denial passed; the
fresh photo access test initially failed, then passed after the approved worker
activation above. Deleted-target completion then passed the separately approved
correction and browser/HTTP checks above.
The already-deleted photo's retained reviewer access was verified separately. No unrelated member post was
repurposed or preserved evidence restored as public content. Hosted employee
routing/promotion remains separate from this localhost-only assignment read;
these checks are not a blanket hosted-parity or production-readiness claim.

## Recovery

Private before/after definitions, SQL/results, fixture receipt and acceptance
evidence are retained outside Git in the owner's temporary directory under
`doji-removal-workflow-20261213` and `doji-removal-completion-20261213`. The latter
contains the guarded fixture SQL, before/after authorization results, final history
and authenticated member-read evidence; its one-off runner was removed after use.
Never expose the requester receipt or hash.
The rollback overlay checks installed-definition fingerprints, disables ownership
commands, restores the captured functions and revokes the new read. It retains
cases, replies, escalation fields, command receipts and audit/history. Roll back
the corresponding Dev UI/route separately; do not delete records or evidence.
