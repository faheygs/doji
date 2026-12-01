# Mobile network stalls — December 1, 2026

Investigation remains open. These observations are not a production deployment or
a claim that the physical Samsung incident has been reproduced.

## Correlated server evidence

Sentry `REACT-NATIVE-2Y` / issue `7875879231`, Android 1.0.15 (35), records a
badge-tiers first attempt with HTTP 200 headers in 677 ms, followed by an unfinished
body read. Its 8-second deadline settled after 41,005 ms across background/resume.
The final retry timed out before headers. The existing catalogue cancellation gap
is fixed in candidate `3b94c6b`; the broader ten-read burst remains unattributed.

Read-only production Supabase gateway inspection matched the first attempt exactly:

- Request ID: `01a22fcb-1932-721b-8842-a90c659384e7`.
- Request Cloudflare ray: `a62f3c95195faebe`.
- Gateway timestamp: `2026-12-01T04:09:29.138Z` (November 30, 9:09 PM Mountain).
- Path: `/rest/v1/badge_tiers`; HTTP 200; 30 rows; origin time 41 ms;
  upstream service time 3 ms; one upstream attempt; dynamic/noncached response.

This excludes a slow origin query for that attempt, not downstream packet loss or
native body-delivery/cancellation problems. A bounded three-minute gateway lookup
found 26 OkHttp requests. Several other read paths appear around 04:10:25–27 UTC,
after foregrounding at 04:10:16 UTC. User-agent/time matching alone is not sufficient
to attribute those rows to individual timed-out attempts. No absent log is treated
as proof that a request never reached the service.

## Native investigation boundary

Pinned Expo 57.0.33 still has Android buffered `text()`/`arrayBuffer()` waiters that
wait only for `BODY_COMPLETED`; cancellation/error transitions and a subsequent
unconditional completion need native fault qualification. These are also discussed
in upstream issues [48124](https://github.com/expo/expo/issues/48124) and
[50213](https://github.com/expo/expo/issues/50213). Their reports are leads, not proof
of this incident. The app already bounds its outer read and propagates cancellation;
changing that deadline or suppressing alerts would not repair a native stall.

Required next control: real Expo/native stalled-body, disconnect and cancellation
tests on the pinned release artifact, followed by concurrent recovery reads and
background/resume. Compare both the pinned production transport and any candidate
before changing native code. Dev-only controls below narrow this requirement but
do not replace release-artifact qualification.
Do not replace fetch globally, increase timeouts or add concurrency limits without
reproducing the mechanism. Keep the historical quick HTTP 504 incidents separate.

## Local qualification

The full candidate previously passed 324 suites / 5,731 tests and root static
checks. A focused repeat passed 27 lifecycle/catalogue/Expo-JS/diagnostic tests.
These tests use synthetic boundaries; they do not establish native network parity.

The missing external `mobile-development.env` was restored from the existing EAS
development environment's two public client values and reviewed development profile.
The launcher validated Staging database, gateways and DSN, with push/reporting off.
No provider secret, production configuration or cloud build was used.

Candidate `3b94c6b` is served by local Metro to the existing Doji Dev client on
`Doji_Staging_API_36`. The synthetic Staging account's profile and badge catalogue
loaded, and remained visible after background/resume. This is Dev-against-Staging
smoke evidence, not a newly installed Staging artifact, physical-device acceptance,
submission-flow acceptance or reproduction of the ten-read incident. One Ably XHR
warning occurred while backgrounded; it is not evidence of a Supabase root cause.
With emulator Wi-Fi and cellular disabled, cached profile/badges remained visible.
Both connections were restored and the profile refreshed without manual reload.
Expected Ably network warnings during the forced outage are not new incident evidence.

## Real Dev native-body controls

Two repeat runs used the existing Android Dev client's actual Hermes/Expo/JSI
fetch against a credential-free host-loopback server via a temporary emulator
reverse mapping. No app source, global fetch implementation, authentication or
remote data was modified. The debugger evaluated only the synthetic transport
controls, not UI state. The temporary server, mapping and debugger result were
removed afterward; Metro's existing 8081 mapping remains.

Each run made 17 GETs: five sequential healthy controls, four fault controls and
eight concurrent healthy recovery reads. Each fault response declared 100 bytes.
The stall sent six bytes (`{"ok":`) and remained open; cancellation occurred
250 ms after headers. The disconnect sent eleven bytes (`{"ok":true}`), then
destroyed the connection after 150 ms, before its declared body length. Tests used
a 2-second observation ceiling, not a change to application deadlines.

| Body consumer | Canceled stalled body | Disconnected short body |
| --- | --- | --- |
| Expo `response.text()` | Incorrectly resolved six partial bytes in 267–269 ms | Incorrectly resolved eleven bytes in 156–169 ms |
| Expo `response.body.getReader()` | Rejected `AbortError` in 259–263 ms | Rejected `Error` in 154–159 ms |

All thirteen healthy reads per run returned the complete fixture. Eight concurrent
recovery reads completed in 10–21 ms. Thus this reproduces a body-consumption defect
in the installed Dev native runtime, **not** persistent queue starvation or the
production ten-read stall. The older Dev binary has not been byte-qualified against
production Android 35; identical native behavior in that artifact remains a gate.

The initial control was confounded by Expo's Dev-only network inspector: its
`peekResponseBody` buffers small JSON responses before exposing headers. The two
usable repeat runs used `Accept: text/event-stream` **only on localhost fixtures**,
which the installed inspector's `shouldParseBody` explicitly exempts for testing.
Response content type remained JSON. No application request header was changed.
Without that exemption, time before headers is not evidence of production behavior.

Pinned source inspection is consistent with the finding: `NativeResponse.kt`
records an I/O error but subsequently sets `BODY_COMPLETED`; `ExpoFetchModule.kt`
buffered waiters resolve on completion without checking that error. Do not infer
that changing to streams fixes all stalls: the production burst also included
requests failing before headers, and those have not been reproduced here.

Production, Sentry issue status, backend configuration, release policy and installed
Staging build 14 remain unchanged. Paid builds and release remain separately gated.

## Release-native comparison and repair

The retained production 1.0.15 (35) AAB SHA-256 is
`564951c9290f9a5886a6ef6524f8dcd0133ccf2a1ee93edeaaac3001a2783a89`.
Its compiled Expo classes confirm both buffered waiters accept only completion
and the response pump overwrites an error with completion. This matches the
pinned source, not merely the older installed Dev client.

The narrow repair follows the Android error-path changes in
[Expo PR 49324](https://github.com/expo/expo/pull/49324), merged as
`cc8beba505624f652de77ac197fc20033b1cd01d`. It rejects failed buffered/late-stream
reads, preserves the error state and discards partial buffered bytes. It does not
include unrelated JS body-consumption changes or upgrade the SDK. All three
native sources are validated before writes; unknown versions or source edits
fail the build. SDK 57.0.34 does not contain this Android fix.

The separate `com.doji.transportprobe` release package uses the locked native
graph, Hermes and Expo fetch without a Dev inspector or header workaround. Its
synthetic entry has no account credentials and permits network only to loopback.
The fixture checks text, array buffer, immediate/delayed streams, cancellation,
short disconnected bodies, subsequent healthy reads and twenty concurrent reads.

| Artifact | SHA-256 | Result |
| --- | --- | --- |
| Baseline release probe | `b7c1128981112d03d82e5d9783d113a9f72d14fdc0425fee345fd9b5d4c70aab` | 5 incorrect partial successes / 36 checks |
| Repaired release probe | `d7b090701afdb7ee9e26bc149e3e13f0ad51ffe037db6bb121d4eda204426286` | 0 failures / 36 checks, twice |

The baseline failed text/array-buffer cancellation and truncation, plus a reader
attached after disconnection. Repaired faults rejected in 164–447 ms; all 56
healthy reads across both repaired runs succeeded. No watchdog expired. The
fixture watchdog is four seconds and is not an application timeout change.

These are Android API 36 x86_64 local release controls, not an ARM Samsung radio,
carrier or HTTP/2 reproduction. They prove this defect and repair, not the cause
of the entire ten-read incident. Full member-app Staging lifecycle qualification
is tracked separately; neither production nor installed Staging build 14 changed.

Source checks passed: 324 suites / 5,734 tests, full root typechecking, lint, size
and hygiene. The complete 17-area coverage/release CI gate has not been rerun for
this unmerged native candidate. A repeat against the patched installed dependency
passed all 19 focused native-patch/lifecycle tests. No cloud builds or production
changes occurred.

## Full Staging-backed release app

Local APK SHA-256
`3a0fff7dac7f3b8d2c93d630a247927784159be2792452b16c2cb1dfe20a5440`
contains the complete member entry, release Hermes bundle and repaired native
transport. Compiled identity is `com.doit.challengeapp.development`, version
1.0.15/code 1, non-debuggable. That existing emulator-only identity and public
local signing key permit account-preserving installation and same-version rollback;
this is not a store-signed Staging/production release. Preview-profile Staging
database/gateways were validated, OTA disabled, push/reporting off. The relevant
native dependency graph matches production; identity, x86_64 hardware and disabled
delivery/media flags are explicit qualification differences.

The synthetic `@iphonetest1` session survived installation. Profile and badge
catalogue loaded, background/home/foreground recovered, and cached content stayed
visible with both emulator Wi-Fi and cellular disabled. A newly opened friends
list waited while offline and populated with the synthetic Staging friends after
reconnection, without closing the sheet, refreshing or restarting the app. Both
connections were restored. The bounded runtime error read contained no fatal
Android runtime or JavaScript error entries; this is not an assertion of zero
Sentry events or physical-device acceptance.

The original Dev APK (SHA-256
`ad6ddf4184b82d4ad2aafabb5509de181085714dab6614b7eb6f10017b928dd`)
was restored without clearing account data. Installed Staging remains 1.0.15/code
14, last updated November 16. The credential-free probe was removed and its
loopback server/mapping stopped; Metro's 8081 mapping remains. Private APKs and
bounded synthetic results are retained for rollback/reproduction. The native
repair is in the retained release candidate, not retrofitted into the old Dev APK.
