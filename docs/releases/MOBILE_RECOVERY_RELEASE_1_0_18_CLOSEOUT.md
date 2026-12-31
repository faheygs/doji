# Mobile 1.0.18 distribution and closeout

Recorded December 31, 2026 (UTC). Distribution and required-update enforcement
are complete. Initial health review and owner-reported store smoke acceptance are recorded;
the remaining observations below are not represented as completed tests.

## Released artifacts and scope

Both store artifacts use reviewed main
`298f18d59af9296d7d1d31ca4ae1dfe0755618c4` ([PR #142](https://github.com/faheygs/doji/pull/142)).
Its [main quality run](https://github.com/faheygs/doji/actions/runs/52837804562)
passed application, coverage, database and web-migration. The preceding Staging 67
iPhone/Android acceptance is retained in the [candidate record](MOBILE_RECOVERY_RELEASE_CANDIDATE.md).

| Platform | Artifact | Verified distribution |
| --- | --- | --- |
| iOS | 1.0.18 (111), [EAS receipt](https://expo.dev/accounts/faheybaby/projects/doit-challenge-app/builds/a8d84372-56d4-44d6-a9a2-c443a0de9739) | [Public US App Store](https://apps.apple.com/us/app/doji-connect/id6768727326) showed 1.0.18 and recovery/offline release notes |
| Android | 1.0.18 (38), [EAS receipt](https://expo.dev/accounts/faheybaby/projects/doit-challenge-app/builds/7631ab12-4b9f-4afe-be28-06f30dd04399) | [Existing closed Alpha](https://play.google.com/console/u/0/developers/6661342012009308283/app/4972908027141050312/tracks/4699325792611215201), available to selected testers; full rollout within that track, not public production |

Included: bounded Auth response handling, environment-bound native connection
recovery, classified error feedback/Sentry frame handling and consistent offline
feedback with retained authorized cached content and bounded loading indicators.
Experimental recorders, comparison screens, expanded diagnostics and unrelated
portal monitoring are excluded. The original production stall was not reproduced;
its initiating cause remains unconfirmed, not claimed fixed by these mitigations.

Pre-distribution verification checked both production bindings, Android bundle/
upload signature, iOS signing metadata and framework closure, and matching bundle
Debug IDs in successful Sentry upload receipts. OTA remains unconfigured. The two
approved builds used included allowance only. No native build, deployment, backend
change, synthetic production error or diagnostic collection ran during closeout.

## Required-update enforcement

The separately approved December 31 update changed only the two existing
`mobile_release_policy` rows: minimum/latest 1.0.18, iOS 111 and Android 38, enabled.
Store URLs and messages were preserved. A guarded rollback-only rehearsal preceded
the atomic commit; a changed pre-state would abort rather than overwrite it.
Fresh anonymous and authenticated `get_mobile_release_policy` reads matched at
16:50:50 UTC. Eight client version-decision checks required older versions/builds
and accepted the exact store builds and newer versions.

The prompt takes effect on a successful policy fetch; enforcement is not a push,
silent installation or immediate guarantee for already-open/offline clients.
Android's tester audience, track and country settings were not changed.

## Initial production health review

Read-only review around 17:00 UTC, December 31:

- [Sentry production 1.0.18 issues](https://doji-i0.sentry.io/issues/?project=4511550449647616&query=environment%3Aproduction%20release%3A%22com.doit.challengeapp%401.0.18%22&statsPeriod=14d): no matching issues, without an unresolved-only filter. The release view showed zero handled, unhandled, new or regressed issues.
- [Production release health](https://doji-i0.sentry.io/explore/releases/com.doit.challengeapp%401.0.18/?environment=production&project=4511550449647616): one user, zero completed sessions, zero errors and zero transactions in the displayed release period. A 100% crash-free-user label on that sample is not broad stability evidence; session/failure rates were unavailable.
- Runtime `lib/releaseIdentity.ts` sets release `com.doit.challengeapp@1.0.18` with separate `dist` 111/38. Build-upload receipts use build-suffixed identities; checking only those suffixes misses runtime health. Both suffix searches were also empty. No production event was generated to test symbolication; retained matching Debug-ID upload evidence does not establish a newly observed production stack trace.
- Google Play Crashes and ANRs showed no results for **user-perceived** crashes/ANRs over December 3–31. Its displayed data cutoff was December 31, 1:00 AM in the console. This delayed, unfiltered-version view is not proof that every build-38 device is healthy.
- Signed-in [App Store Connect analytics](https://appstoreconnect.apple.com/apps/6768727326/analytics/metrics) was reviewed with Usage: Crashes and App Version: 1.0.18 (iOS). It showed **Not Enough Data**, with a dash rather than a crash total. The latest seven-day preset covered December 24–30; the 90-day view also ended December 30. These opt-in-only, delayed readings do not establish zero crashes or post-enforcement health. Distribution separately showed 1.0.18 Ready for Distribution, build 111.

No Sentry issues were resolved or ignored, and monitoring/filter settings were not
changed. Recheck after meaningful adoption and 24–48 hours of post-enforcement
observation (January 1–2 UTC); no background monitoring task is implied by this note.

## Device acceptance and remaining checks

The owner confirmed the **store-installed iPhone 1.0.18** opens without an update
loop, loads the session/feed, and clears offline feedback on reconnect without
endless loading. This is owner-reported acceptance, not agent-observed UI.

The owner also confirmed an existing Android tester installed **1.0.18 from
Google Play** and passed launch, no update loop, session/feed and offline/reconnect
checks. This is owner-reported store acceptance. The available emulator has only
the sideloaded development and Staging packages, not `com.doit.challengeapp`;
its earlier Staging 67 checks are not substituted for that tester result.

Remaining closeout evidence:

1. Review Sentry/Play/Apple again after the observation window and sufficient
   exposure; investigate any new 1.0.18 regression rather than claiming causality
   from an empty early dashboard.
2. Complete the documentation-only PR's required checks and review before merge.

Local closeout validation passed full root typechecking, lint, source-size,
repository hygiene/link checks and whitespace checks. The two focused update-policy
and release-identity suites passed 30 tests with unmocked socket access denied.
These checks do not replace the exact-head CI required before merging. The owner
approved the required web-only checks for this documentation PR; record their
exact-head results on the PR before review. Native builds, deployments and backend
changes remain outside this closeout scope.

## Retained evidence and recovery

Private artifacts and verification receipts remain outside Git under
`%LOCALAPPDATA%/Doji/mobile-production/2026-12-30-recovery-111-38`.
`enforcement-1-0-18/` retains the exact before/after policy, guarded apply/rollback
SQL, eight decision checks and role-specific verification receipt. Do not commit
provider payloads, keys or native artifacts into this documentation PR.

Reverting policy is a separately authorized configuration action; it does not
uninstall binaries or reverse store distribution. Preserve the snapshots and
existing recovery evidence. Do not replay historical build/release scripts as
part of this closeout.
