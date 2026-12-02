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
and fresh exact-head CI remain required.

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
patch alignment requires repeating release-runtime controls before cloud dispatch.
Physical Samsung radio/carrier attribution remains unproven. No new production
incident is marked resolved merely because local controls pass.

## Rollback and release status

No cloud build or Play submission has been started at this preparation checkpoint.
Do not treat a merged PR as a published binary. Keep existing store availability
and minimum-version policy unchanged until a separately authorized policy change.
Private release artifacts/receipts and the original Dev APK remain outside Git;
temporary probe identity, loopback mappings and keys must be removed after testing.
