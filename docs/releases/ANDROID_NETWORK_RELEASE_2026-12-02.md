# Android network-recovery release preparation — December 2, 2026

## Authorized scope and allocation

The owner approved one Android production-configured build and submission to the
existing closed Alpha audience using included credit. No iOS build, production
backend/web deployment, public Play launch, mandatory-update change or added
spending. Source allocation is 1.0.16 / Android 36; iOS stays 109. Live Play readback
showed 35 (1.0.15) available to the existing selected testers, with no pending draft.
Expo readback showed $45 included credit remaining and no newly created build.
One Android medium build is expected to use $1; recheck before dispatch.

Production configuration, upload-certificate fingerprint, application identity and
mobile-only archive checks passed during preparation. Expo has no configured Play
submission credential; use the existing authenticated Play Console, not a new grant.
These preflight checks do not replace clean exact-main checks or artifact validation.

## Dependency gates

Initial PR #114 CI passed database and all 17 coverage budgets. Application CI
failed Expo Doctor's current SDK 57 patch matrix; web tests passed but its security
audit failed. Neither gate is waived. Root Expo packages now follow that matrix,
including Expo 57.0.34 and Router 57.0.32. All three normalized Android fetch source
hashes are unchanged from 57.0.33, so only the reviewed SDK-version guard changes.
Expo Doctor passed 21/21 after alignment, as did root typecheck, lint, size and
hygiene and 19 focused transport/lifecycle tests. Release-native requalification
passed below; fresh exact-head CI remains required.

The owner separately approved targeted web security updates and the normal automatic
admin-Staging pipeline. Next 16.4.5 and React Router 7.18.5 are the smallest published
patches covering the audited advisories; cross-spawn is refreshed within ESLint's
existing compatible range. Root/web lockfiles remain separate. No blanket audit fix,
new framework major or production website deployment is included.

References: [React Router security patch](https://github.com/remix-run/react-router/releases/tag/react-router%407.18.5),
[Next patch](https://github.com/vercel/next.js/releases/tag/v16.4.5),
[cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m).

## Native qualification and limits

The [December 1 investigation](MOBILE_NETWORK_STALLS_2026-12-01.md) retains the original
before/after release-native controls and full Staging member-app acceptance. Expo
57.0.34 patch alignment was requalified in release mode on December 2:

- Two HTTP/2 fault runs passed 32 checks each, including recovery through a new
  connection, subsequent reuse, and exactly one execution of the synthetic write.
- Two buffered-body fault runs passed 36 checks each, including truncation,
  cancellation, streaming and concurrent healthy reads: 136 checks total.
- The full Staging-bound member release retained the synthetic account and loaded
  profile, badge catalogue and friends. An uncached friends list remained loading
  while offline and populated after reconnecting without navigation or refresh;
  background/resume preserved the account and populated view. Process-scoped
  AndroidRuntime/ReactNativeJS error capture was empty. Reporting was disabled;
  no participation, messages, push or balance writes were performed.
- The original Dev 1.0.8 APK was restored, the probe app removed and probe loopback
  mappings removed. Installed Staging was not replaced. Private APKs and JSON
  results remain in the December 2 native evidence directory outside Git.

Web qualification passed typecheck, lint, production/connected builds, artifact
checks and 160 browser tests (two configured skips). One local Windows Vitest
configuration-fixture test failed; its direct Node control passed and Linux
web-migration CI passed at `1cd13f8`. Do not describe that local unit suite as green.
CI run `46926080328` passed the database and web jobs and application tests, Expo
Doctor and root audit, but stopped at the separate orchestrator tooling audit:
Miniflare pins vulnerable `ws` 8.21.0. The owner approved a narrowly scoped tooling
fix: a Miniflare-only npm override selects `ws` 8.23.1 while retaining Wrangler,
Miniflare and workerd versions. Clean install, zero-finding tooling audit, strict
Worker typecheck and the real-workerd synthetic monitor regression passed. A
dependency regression verifies actual Miniflare resolution. No Worker code,
bindings or deployed service changed. Fresh exact-head CI remains required.
Root audit retains noncritical findings and
web audit retains moderate development-tool findings.

Physical Samsung radio/carrier attribution remains unproven. No new production
incident is marked resolved merely because local controls pass.

## Rollback and release status

No cloud build or Play submission has been started at this preparation checkpoint.
Do not treat a merged PR as a published binary. Keep existing store availability
and minimum-version policy unchanged until a separately authorized policy change.
Private release artifacts/receipts and the original Dev APK remain outside Git;
temporary probe identity, loopback mappings and keys must be removed after testing.
