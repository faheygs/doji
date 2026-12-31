# Mobile recovery release candidate

Current status: 1.0.18 / iOS 111 / Android 38 is distributed and enforced; see the
[December 31 closeout record](MOBILE_RECOVERY_RELEASE_1_0_18_CLOSEOUT.md) for exact
scope, verification and outstanding observation/device checks. The sections below
preserve the state at each preparation step; their earlier build/approval gates
are not current blockers or instructions to repeat completed operations.

Retained recovery/error handling merged through PR #138; offline feedback merged
through PR #140 at reviewed main `95ae084`. Standalone Staging 67 was accepted on
the Android emulator and owner-tested iPhone. Production-build enablement merged
through PR #141 at `4ac3fdb`, followed by metadata PR #142 at `298f18d`.
Original stall investigation is
closed as not reproduced, with its initiating cause unconfirmed; do not restart
diagnostic collection as part of this release preparation.

## Included and excluded boundaries

- Auth response deadlines span headers and JSON consumption; late results after
  foreground return cannot install an expired session response. Existing deadlines
  and command retry policy remain unchanged.
- Typed timeout evidence survives command wrapping. Intentional cancellation,
  HTTP rejection and unexplained native aborts remain distinct. Auth UI names
  uncertain signup/reset results without claiming rollback or resending automatically.
- Android client-generation recovery binds the qualified algorithm to exact
  environment-specific hosts and identities, never a combined allowlist. The
  explicit disabled transform retains the prior byte-verified production policy
  for source rollback. Native changes require separately approved builds.
- Sentry frame handling preserves application mapping and the existing privacy
  sanitizer. Staging and production representations retain existing numeric Hermes
  offsets separately from application source coordinates; sampling, event budgets,
  collection settings and application Debug IDs remain unchanged.
- No account/profile monitoring, portal/SQL changes, optional request-start
  instrumentation, native recorders, comparison screens or diagnostic uploads.

The iOS session-generation helper is extracted into `plugins/ios-session-recovery`.
The npm postinstall hook runs only in a validated macOS EAS iOS builder, pins Expo
57.0.34/Core 57.0.26 and validates the complete input set before writing. It patches
only the builder's dependency copy and selects source-built Expo/Core/Camera in
that isolated package copy. Production changes only the template's two exact host
literals and its bundle allowlist, not the recovery algorithm. Android and ordinary
npm installs do not read or mutate iOS recovery inputs. Interrupted installs fail closed; exact repeats
are safe. No recorder, fixture admission, custom trust or network inspector is added.
Preparation runs before Expo prebuild/CocoaPods, not EAS's later post-install hook.
Historical camera-comparison profiles remain unchanged. These source checks are
not Swift compilation or acceptance of a new binary. Each native build remains
separately gated. See [Expo build order](https://docs.expo.dev/build-reference/npm-hooks/).

## Error-report coverage and limits

| Question | Existing or retained evidence |
| --- | --- |
| What operation failed? | Allowlisted operation, area, fixed failure classification |
| Where did it fail? | Session wait, headers or body when observed; unknown otherwise |
| How long and after how many attempts? | Existing deadline/elapsed fields, first failed attempt and terminal attempt where available |
| Can an operator correlate it? | Existing local request/session references and safe server request references when returned |
| What was the device doing? | Existing allowlisted release/device context, lifecycle/network observations and bounded timeline |
| Can the stack be mapped? | Application frames retain release mapping; Hermes engine frames are not fabricated application source |

These are coverage categories, not a promise that every event has every field.
Auth before response headers cannot provide a server request ID; native DNS/TLS
phases and carrier/provider causes are unavailable without additional evidence.
OS connectivity is not server reachability. No report should infer that an
uncertain write failed remotely. Credentials, raw bodies, query arguments and
member content must remain excluded; existing deduplication/rate caps stay intact.
Expanding production diagnostic collection is outside this candidate.

## Validation and remaining gates

Fresh locked root install completed. Ten focused offline Jest suites passed
250 tests with socket access denied. An initial custom runner omitted `NODE_ENV=test`
and failed during Reanimated setup before executing tests; correcting the runner,
not application/dependency code, resolved it. Expected synthetic Auth timeout
console output is not a live incident. Diff whitespace checks pass.

The full Jest run passed 336 suites / 5,908 tests before the final build-hook order
correction; focused integration tests cover that correction. Typecheck, lint,
source-size and hygiene checks passed locally. Independent coverage budgets and
all four PR CI jobs remain required on the exact submitted commit.
The owner approved required web-only
builds for those checks. No iOS/Android build, provider mutation, production activation
or store submission is authorized. Retain existing rollback artifacts; source
preparation does not change installed binaries.

## Offline acceptance follow-up to Staging build 66

The owner reported missing Feed offline feedback and error-plus-endless-loading
on other iPhone screens. Android reproduced a Leaderboard refresh still spinning
after 12 seconds offline. A paused TanStack refetch can remain unresolved until
reconnection; the gesture must not use that promise as its unbounded busy state.

The follow-up source on reviewed main `f404b8e` separates bounded refresh UI from
read completion, shares offline/read feedback, and retains authorized cached content.
Cold paused reads are not empty success or missing records. Failed challenge reads
do not navigate the camera route away. Confirmed-submission feed handoff still
shows reconciliation rather than a premature empty feed. Writes, authorization,
native transport and diagnostic collection are unchanged.

Existing Android Dev binary, connected to Staging, verified network loss/recovery
for Feed, Profile, Leaderboard, Friends and My Submissions: cached content remained,
refresh indicators stopped and the offline notice cleared without manual reload.
Opening Blocked users cold while offline showed connection feedback, then its
authorized empty result automatically after reconnecting. No member writes were
made. Emulator Wi-Fi/data were restored. Local XML/screenshots are retained in the
private `mobile-staging/recovery-66-f404b8e` evidence directory outside Git.

Final local checks passed 338 Jest suites / 5,923 tests, full typecheck, lint, source
size, whitespace and hygiene. Exact-head PR/coverage checks remain release gates.
No additional build or production change was made. Installed standalone build 66
does not contain this follow-up; updated standalone iOS/Android qualification needs
separate build approval. These Dev observations do not close iPhone acceptance.

## Standalone Staging 67 acceptance

Both internal-distribution artifacts use main `95ae084` and version 1.0.17 (67):
[iOS build](https://expo.dev/accounts/faheybaby/projects/doit-challenge-app/builds/d575481d-1b84-40fd-be47-981a54147adc)
and [Android build](https://expo.dev/accounts/faheybaby/projects/doit-challenge-app/builds/0db1167c-4582-4069-a925-a5751c814d64).
Artifact identity, Staging bindings, signatures and matching source-map Debug IDs
were verified before installation. iOS retains the required source-built framework
closure; experimental native capture is absent. OTA updates remain disabled.

Android emulator acceptance covered Feed, Profile, Leaderboard, Friends and
My Submissions with retained cached content, bounded refresh indicators, connection
feedback and automatic reconnect recovery. A genuinely cold Account status read
showed connection feedback rather than a fabricated result, then loaded while
continuously foregrounded after reconnecting. Background return retained the
session. Blocked users exercised a persisted empty cache, not a cold-read claim.
The owner reported that installed iPhone testing passed. No physical Android
performance claim or confirmation of the historical stall's cause follows.

Private artifact and device receipts remain outside Git in the owner's
`mobile-staging/recovery-67-95ae084` evidence directory. No member writes or new
diagnostic collection were needed for the final Android offline checks.

The owner approved source-only production bindings for the tested native recovery
and Hermes mapping representation and required web-only CI builds. Remaining release
preparation: exact-head PR checks, store version/build-number
allocation and fresh signing/configuration/allowance checks. Production native
builds, distribution and release-policy changes each require separate approval.

Local source preparation passed 339 Jest suites / 5,933 tests with external socket
access denied, full typechecking, lint, source-size, hygiene and whitespace checks.
The 38 dependency/browser-policy regressions and offline fanout model also passed.
These initial preparation checks predate the final Android/Sentry source changes;
fresh exact-head CI and later native artifact qualification remain required.

## Release metadata and pre-build checks — December 30, 2026

PR #141 main [quality run](https://github.com/faheygs/doji/actions/runs/52822426682)
passed application, coverage, database and web-migration. Application passed
339 suites / 5,940 tests; all 17 coverage budgets passed. The automatic admin plan
skipped packaging and deployment. This does not qualify an unbuilt binary.

The separate source-only allocation is **1.0.18 / iOS 111 / Android 38**. It changes
only `app.json` metadata and release guidance, not recovery, diagnostics, portal
code, dependencies, environment settings or release enforcement. EAS production
history still ends at iOS 110 and Android 37 (1.0.17); Google Play also shows code
37 available on closed Alpha. App Store Connect's latest upload is 1.0.17 (110),
complete on December 10, with no newer upload in the current history.

Read-only preflight verified the existing production identity and database/Worker
bindings, anonymous-key project/role, production Firebase package, local version
source, disabled auto-increment and medium build classes. EAS has no diagnostic,
comparison or workflow-reporting override in its production variables. Sentry DSN
and upload token are configured as builder-only secrets: presence is verified,
not their inaccessible current values. The production guard passed with explicit
presence-only placeholders for those two secrets; real builder validation and
artifact source-map checks remain required. No secrets were changed or exported.

EAS records the existing App Store distribution certificate/profile as active,
expiring May 12, 2027, and a default Android keystore for `com.doit.challengeapp`.
Google Play app signing is enabled and its upload SHA-256 fingerprint matches
EAS's default keystore. Apple's portal confirms the exact EAS distribution
certificate and App Store profile, active for the production bundle/team with
the same May 12 expiry. An unrelated old production-identity Ad Hoc profile is
invalid; the verified App Store profile is not affected. No signing material was
downloaded, regenerated or revoked. Signing can still change after this preflight.

Expo Free usage currently reports 11/15 iOS and 2/15 Android builds used, leaving
4 iOS and 13 Android included builds. Billing shows $0.00 upcoming. Recheck capacity
immediately before any separately approved launch; no overage, native builds,
submissions, deployments or additional diagnostics are authorized by this PR.
Play also displays February 2027 trader-status/DEX notices; these were observed,
not resolved or accepted as part of metadata preparation.

Metadata checks passed full root typechecking, lint, source-size, hygiene,
whitespace and mobile-variant isolation tests. All four exact-head PR jobs remain
required before merge. After merge, recheck main, included capacity and the release
environment, then obtain explicit native-build approval. Store artifacts still
need identity/signature/framework and source-map verification before distribution.
