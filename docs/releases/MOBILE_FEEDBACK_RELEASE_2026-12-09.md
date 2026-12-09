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
