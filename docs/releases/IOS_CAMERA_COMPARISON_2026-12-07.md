# Staging iOS camera comparison

## Scope and qualification

Prepared from reviewed main `e6d379668c4bcb775f5124cd2ac39e38dffa9fcb`.
This experiment tests an early native picker crop-workaround hypothesis; it is
not a confirmed fix for the production iPhone hang. The incident's capped native
stack does not identify its initiating caller. The owner's iPhone 16 / iOS 27.3
was smooth; the affected iPhone 13 / iOS 27.2.1 is unavailable.

Both arms use the existing Expo internal/ad-hoc Staging installation route,
Release configuration and `com.doit.challengeapp.staging`. Install A then B over
the same Staging app, retaining its account; they are not side-by-side apps.
No TestFlight app, production binary, backend, portal or signing change is required.
Unrelated local incident fixes are excluded.

- A / build 54 retains Expo's early `fixCannotMoveEditingBox()` call.
- B / build 55 skips only that call for camera capture with editing disabled.
- Library/editing behavior stays unchanged. Both arms use the same patch and
  dependencies; the native experiment flag selects the one behavior difference.
- The patch requires picker 57.0.22 and exact reviewed native source hashes.
  Unknown source fails closed; ordinary builds reject a comparison-patched picker.
- Both arms suppress Sentry initialization/uploads, Staging push registration and
  workflow reporting. Local markers are off. This deliberate telemetry difference
  from production limits conclusions; a smooth comparison cannot rule out the hang.
- OTA is disabled. No automatic build-number increment or store submission exists.

## Recorded read-only preflight

December 7, 2026, 21:05–21:08 UTC: Expo showed $44 included build credit remaining;
two medium iOS builds were estimated at $4 total included usage. Staging ad-hoc
metadata contained the previously verified iPhone, with certificate/profile expiry
May 12, 2027, and no pending iOS builds. Preview bindings were validated privately.
54/55 exceed recorded historical Staging build 53; they are source allocations,
not provider reservations. Recheck allowance, queue, signing and numbers before
any separately approved dispatch. Provider metadata is not an Apple revocation check.

## Tests and remaining gates

`node --test scripts/test-ios-camera-comparison.mts scripts/test-mobile-variants.mts`
checks environment/identity/expiry gates, Sentry suppression, profile separation,
native patch guards/idempotence and plugin configuration using synthetic fixtures.
The existing `scripts/build-bootstrap.test.mts` CI entry imports these tests;
no workflow, root package or lockfile change is needed. Root strict typing, lint,
size/hygiene and all protected exact-head checks remain required before merge.
Source tests do not compile Swift or establish physical-device acceptance.

After protected merge/main checks, ask the owner before starting either build.
Verify both artifacts' embedded Staging bindings, experiment flag, disabled
collection, signing/device eligibility and matching dSYMs before installation.
Then compare the same harmless camera task: cold/warm entry, capture, cancel,
retake and return. Record where any pause occurs. Do not change challenge timing
or create test submissions without the relevant approval.

## Diagnostic capture and rollback

Manual on-device Apple sysdiagnose is independent of Expo signing and can be
requested around a reproduced pause without adding TestFlight or a service.
It contains device-wide private data: obtain separate consent before capture,
keep it private, and do not upload it to Sentry or commit it. Native stack analysis
and symbolication may still need a Mac; no such analysis is currently qualified.

Optional local OS signposts use fixed phase names, no member/media values or
network upload, an absolute expiry within four hours and a 40-launch process cap.
They are build-time opt-in: enabling them requires separate consent and rebuilt
artifacts; an off build cannot enable them remotely. Manual sysdiagnose remains
a separate consent decision. No diagnostics or cloud builds are authorized by PR.

To stop the experiment, install an approved ordinary Staging binary built with
fresh locked dependencies. No backend rollback is needed. Retain matching private
symbols/approved evidence for analysis; never substitute a production install.

## References

- [Expo internal distribution](https://docs.expo.dev/build/internal-distribution/)
- [Expo EAS build configuration](https://docs.expo.dev/build/eas-json/)
- [Expo native debug symbols](https://docs.expo.dev/eas/observe/errors/#find-the-debug-symbols)
- [Expo usage pricing](https://docs.expo.dev/billing/usage-based-pricing/)
- [Apple iOS sysdiagnose instructions](https://podcasters.apple.com/assets/iOS-sysdiagnose-logging-instructions.pdf)
- [Upstream picker workaround change](https://github.com/expo/expo/pull/45554)
