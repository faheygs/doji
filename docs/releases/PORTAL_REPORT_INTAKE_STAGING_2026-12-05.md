# Staging report intake and persistent review acceptance

Scope: localhost Dev at port 4313 and Staging `ohrcupagdoilkwhecict` only.
The owner explicitly approved both backend corrections and full-flow testing.
No production deployment, permission expansion, email/push send or paid build.

## Installed contract

`supabase/overlays/report_intake_preservation_v1.sql` passed the offline database
harness, then a rolled-back Staging installation rehearsal. The exact source was
installed disabled and activated only after guards verified unchanged public/Auth
function definitions/grants, unchanged report rows and nine captured records.

- Existing authorized projection baseline MD5: `78cbd3a24e47705c334c42bf95ef548c`.
- Installed source SHA-256: `c98661937a4a9b53b4add5ca8a78d48f51e7f87c7225b9faaa1f702f67ac8461`.
- Public/Auth definitions plus ACL fingerprint before/after:
  `fc2606f1b1e1172beadc3fd671812507`.
- Source report-row fingerprint at installation:
  `ee02cd9bc2e1cd0c7a46ca9c54cb47ce` (subsequent explicit test actions change it).
- Four pending complaints without decisions were preserved; five historical
  decided records remain `legacy_unavailable`. No reconstruction from rationale.
- New report insertion captures its original notes once in an indexed private
  row. Direct client/employee reads are denied; report deletion owns its lifecycle.
- Existing post-authorization projections add the explicit original-statement
  contract and category/target titles. UUIDs, reference mappings, ordering,
  permissions, keysets and page bounds remain unchanged.

The retaining inverse disables capture/projection without deleting saved text.
An additional live transaction exercised that inverse and verified all nine rows
remained, then rolled back; the feature remained enabled afterward. The offline
suite also verifies disabled compatibility and reactivation. Reports created while
disabled are not silently backfilled on reactivation; review that gap before any
later re-enable after a real rollback.

## Connected acceptance

RPT-0025 (`99350000-0000-4000-8000-000000000002`) was used for the real Staging
command flow; RPT-0024 and picture report RPT-0027 remain pending/unassigned.

1. Request information through the Dev dialog created request
   `e6985c0d-342e-4672-b46e-8a0e34e7ae28`. The mounted record changed to Information
   needed and ordinary request/closure actions disappeared.
2. The existing member reply RPC ran as the exact synthetic reporter Test atlas 001,
   under transaction-local authenticated claims, with key
   `staging-intake-reply-20261205-0025`. It returned `replayed=false`. No Auth record
   or grant changed. This is backend-to-portal acceptance, not a new phone UI test.
3. Without page refresh/navigation, the reply appeared, status returned to In
   progress and ordinary actions became available.
4. Close without action used a distinct reviewer rationale and member-notice text.
   Decision `99bb09cb-6864-423c-b7e9-8616daaa784d` completed the record. The original
   complaint, reply and rationale remained separately visible. Activity attributed
   the request/decision to Gavin and reply to Test atlas 001 with timestamps.
5. Reports and My work/Completed displayed meaningful category/target titles.
   From RPT-0024, Related cases showed RPT-0025's original complaint and distinct
   decision explanation, with actor and date. No current-case finding was inferred.

Final database readback: feature enabled, nine retained intake rows, unchanged
public/member function+ACL fingerprint, exactly one test decision, original
complaint distinct from mutable notes, zero push/email delivery events and zero
email delivery records for that decision. No content/account enforcement executed.

## UI and validation

Review, complaint and reported content stay mounted while standard MUI accordions
expand Related cases or Activity below them. Ordinary protected media authorizes
once by default; collapse/show does not reauthorize or change content. Restricted
media remains opt-in. Existing signed-preview expiry still requires explicit
reauthorization; no public fallback, automatic retry or renewal was introduced.

The actual @iphonetest1 Staging photo on RPT-0027 was used for browser verification,
not a copied image or UI fixture. Photo collapse/show and supporting-history toggles
retain the review panel. Existing post visibility, audience and storage are unchanged.

Validation passed: 84 focused web tests across 11 files, web TypeScript,
tooling TypeScript, changed-file ESLint, and the full report-conversation database
harness (assignment, workspace scope, readable references, history permissions,
intake/decision/replay, member isolation and retaining rollback). The tests use
network-disabled disposable databases/synthetic inputs. This is not a merge gate,
hosted portal artifact release or production-readiness claim for all moderation.
Repository hygiene/document-link checks and `git diff --check` also passed.

The earlier [walkthrough](PORTAL_REPORT_WALKTHROUGH_2026-12-05.md) records the
pre-correction state; this acceptance supersedes its two backend gaps.

## Subsequent Dev layout and media-lifetime refinement

Complaint and reported content now share a compact MUI Card; the embedded
CardMedia preview removes the nested media card. Related cases and Activity remain
independent disclosures below the persistent review. Browser checks used RPT-0027
at the normal desktop viewport and 1440 × 900; the narrower layout stacks without
horizontal overflow. No report, post, permission or storage mutation was performed.

This refinement supersedes the manual-expiry behavior described above: loaded
media is no longer removed by a UI timer. A failed fetch of an expired URL can
reauthorize once for ordinary auto-preview media. Denials remove the preview;
restricted content and further failures require explicit retry. Signed-URL lifetime
and authorization are unchanged, with no polling or public fallback.

Validation: 90 focused tests across 11 files, web TypeScript, changed-file ESLint,
repository hygiene/link checks and whitespace checks passed. Tests cover retention
past ten simulated minutes, one bounded recovery, denied recovery, non-expiry
failure, restricted opt-in recovery and aborted late results after unmount.
The live photo also remained loaded with the same URL throughout 297 seconds of
observation, beyond the former 270-second UI timeout, including disclosure and
collapse/show interactions. No expired-preview message appeared.
