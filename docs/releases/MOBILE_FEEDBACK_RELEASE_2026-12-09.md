# Retained mobile feedback release preparation

## Scope

Prepared from reviewed main `b48712fe75ccaf458f455819c3ecd922dfff35d7` on
`codex/mobile-feedback-release`. The owner's Dev checkout remains untouched.

Included: shared spinner/busy states, required-field and participation validation,
safe action-specific errors, explicit immutable retry, account-change fences,
optimistic comment/reaction feedback, profile recovery, offline/paused read states
and the supporting app-wide regression tests. Existing monitoring is preserved.

Excluded: OpenAI integration, automatic content flags, spam timeouts, word-filter
removal, all experimental moderation SQL/tests, portal redesign, backend permission
changes, native camera comparison changes, dependency upgrades and release numbers.
The original content filter and its diagnostic validation contract are unchanged.

The earlier Staging public-profile permission repair is not a production dependency
deployment in this PR. Production permissions must be independently checked before
release; do not replay Staging SQL blindly. No credentials, provider payloads or
generated artifacts belong in this change set.

## Verification

Full checks run against this isolated branch, not the earlier Dev checkout. Exact
results are attached to the draft PR and its commit-bound quality checks. Preserve
all 17 independent coverage budgets; do not substitute historical green results.

Review reproduced and corrected a comment-retry ambiguity: a later authorization
or validation rejection cannot prove that an earlier unacknowledged comment was
not saved. Regression coverage preserves the original payload/key across retry
and remount, prevents replacement submissions, and accepts only a confirmed receipt.

## Read-only build preflight

December 9 Expo readback showed Starter included credit of $45, $5 used and $40
remaining. Latest recorded production artifacts were iOS 1.0.15 (109) and Android
1.0.16 (36); Staging camera comparison builds 54/55 were finished. These are Expo
artifact records, not current store availability or reserved build numbers.
The checked-in production counters still equal those previously used counters.
Allocate fresh numbers and verify store/signing/environment metadata before build
approval. Use ordinary release-mode Staging profiles, not either camera comparison
profile; their deliberately disabled telemetry does not qualify normal release behavior.

## Remaining release boundaries

Protected review/merge, ordinary release-mode Staging native acceptance, live build
allowance/signing/version checks, then separately approved iOS/Android builds and
store submission remain required. No build, merge, hosted change or production
deployment is authorized by this preparation. The unreproduced iPhone camera hang
is not claimed fixed. Earlier physical-phone Dev checks are not final-binary proof.

## Build 56 Android acceptance and accessibility follow-up

PR #116 merged as `3902ba201ece748c5b458f0824664ad1682d8a22`. The separately
approved ordinary Staging pair completed as 1.0.16 (56), with no overage or
production changes. Android build `2bc92c26-4171-40a9-80c5-cda3ba43bbe2` was
installed on the API 36 emulator; iOS build
`2cf5b953-cf30-4d26-a01d-d3ddebea155f` remains subject to owner device acceptance.

Android's signed standalone binary passed required-field gating, profile save and
offline cache retention, suggestion submission/readback, native camera capture and
retake, and photo upload to the feed. An emulator-only offline upload failure kept
the photo available for explicit retry. An offline comment retained its uncertain
payload; reconnect did not submit it automatically, and explicit retry produced one
comment. Offline reaction failure restored the prior selection; online retry saved
the chosen reaction. Photo, comment count and reaction survived cold restart.
Staging push delivery was freshly verified disabled before these synthetic writes;
both emulator radios were restored afterward.

The binary exposed a shared accessibility defect: React Native Android 0.86.3 can
retain the native content description when an explicit loading label is removed.
The follow-up keeps an explicit current action label in every state; rich children
require their own label. In the existing Doji Dev client against Staging, native
accessibility dumps verified `Submit to pool` after success, `Retry original idea`
after failure, and `Submit to pool` after successful retry. No new native build was
started. This source fix is **not included in build 56**.

Follow-up local checks passed: 328 Jest suites / 5,812 tests (including 21 shared
button tests), complete root typecheck, lint, size, hygiene and diff whitespace.
These are local results, not protected exact-head CI or a new 17-budget coverage
qualification. Private screenshots and accessibility dumps remain outside Git.
No physical Android/TalkBack listening or affected-Samsung acceptance is claimed.
The expired-window case was not rerun in build 56: the owner’s active multi-day
iPhone test was left unchanged. Recovery/email, purchases and push delivery were
not exercised. Review/CI and explicit approval still precede any replacement build.

## Version and build-number allocation

PR #117 merged as `e7cea8fa4f0bf7f268d0461136c946c67ba7a5e4`; main quality
run `48422878045` passed application, coverage, database and web-migration.
The automatic admin-Staging run `48426222080` skipped package and deployment.
The later standalone Android 56 expiry test used an isolated synthetic account:
Share disabled at the server-authorized deadline without refresh, tapping it made
no post, and foreground reconciliation kept it disabled. The owner's iPhone test
window was unchanged. Its private receipt closes the earlier expiry-test gap.

December 9 read-only store checks confirmed Apple 1.0.15 (109) as released and
the latest upload, and Google Play 1.0.16 (36) as the latest uploaded closed-Alpha
release. This source-only allocation uses **1.0.17 / iOS 110 / Android 37**, keeping
the marketing version shared and advancing both previously used build counters.
Only those three `app.json` values change; app identities, EAS profiles, bindings,
dependencies, original word validation, moderation, backend and portal code do not.
Staging's independently supplied build number remains separate; 57 is the next
candidate after 56, subject to a fresh allocation check at approved dispatch.

Production and Staging profile/My Submissions read grants, policies, reviewer
relationship and helper definitions matched in read-only catalog checks; no SQL
repair was needed or performed. Expo's signing metadata remained valid and the
included credit readback was $37 remaining. These dated checks do not reserve
capacity or replace fresh signing, credit and unused-number checks before builds.

This allocation still requires its own exact-head/main checks and owner build
approval. Build 56 lacks PR #117's label correction; final replacement-artifact
acceptance remains required. No native build, store submission, minimum-version
enforcement, production change or automatic retry is authorized by this PR.
