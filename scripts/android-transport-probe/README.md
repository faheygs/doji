# Release-mode transport fault probe

Local-only package `com.doji.transportprobe`; never upload it. Uses the pinned
member native dependency graph, Hermes, Expo fetch and release JavaScript, with
a credential-free synthetic entry instead of member authentication/screens.
The generated native project must be a verified **Staging** prebuild. This is
transport qualification, not full member-app or hosted Staging acceptance.

Run `server.mts` with Node 24. It binds only `127.0.0.1:18789`, rejects credentials,
serves complete/truncated/stalled bodies and prints synthetic results. It makes no
upstream requests. The probe's network security configuration allows cleartext
only on loopback and has no external TLS trust anchors. Provider initialization
and Sentry uploads are disabled. The installed member apps are not replaced.

With the workstation's existing SDK/JDK, verified Staging environment and
`EXPO_NO_DOTENV=1`, build `:app:assembleRelease` using
`--init-script ../scripts/android-transport-probe/init.gradle` and
`-PreactNativeArchitectures=x86_64`. Inspect the compiled application ID,
non-debuggable flag and network policy before installation on the approved AVD.
Reverse only port 18789; launch the generated Staging MainActivity under the
separate probe application ID. Remove that mapping and stop the fixture afterward.

Run the identical fixture before and after applying the guarded native repair.
Each run checks buffered text/array-buffer and immediate/delayed streaming,
cancellation after headers, a short body disconnected before Content-Length,
healthy reads after each fault, and twenty concurrent recovery reads. A watchdog
is a test failure, not a successful cancellation. No Dev inspector exemption or
request header workaround is used. Retain bounded results and artifact hashes
in private qualification evidence; do not commit binaries or provider payloads.

These HTTP/1.1 loopback controls do not prove physical Samsung/carrier/HTTP2
behavior or explain every production timeout. Qualification must also include
the actual Staging app, lifecycle transitions and authenticated authorized reads.

## HTTP/2 dead-route control

`h2-server.mts ABSOLUTE_PRIVATE_FIXTURE_DIRECTORY` binds TLS origin 18791,
TCP fault proxy 18790 and result receiver 18789, all on loopback. It drops both
directions on an existing connection after partial response headers/body while
leaving new connections reachable. It rejects credentials and unknown paths,
and retains bounded synthetic receipts in that private directory.

Supply a short-lived self-signed certificate with IP SAN `127.0.0.1` as
`res/raw/probe_certificate.pem` and its private key as `key.pem` in that directory.
The fixture's `res/xml/probe_network_security.xml` must have an empty base trust
store, allow only `127.0.0.1`, and trust only `@raw/probe_certificate` for that
domain. Never install its certificate in the workstation/system trust store or
disable hostname verification. Use existing local certificate tooling; no
cloud service, production credential or account is required.

Set `DOJI_TRANSPORT_PROBE_H2_FIXTURE` to that directory for `init.gradle`; it selects
`h2-entry.tsx` and the private TLS resources. Reverse only 18790 and 18789. The
generated Expo client's member-host allowlist must be replaced with `127.0.0.1`
and an empty gateway **only in this probe's disposable generated dependency**;
restore it before any member build. Baseline replaces the recovery builder with
the original provider `newBuilder()`. Do not weaken the committed source guard
or add loopback to a member release's allowlist. Retain before/after APK hashes.

The HTTP/2 suite exercises caller cancellation with the unchanged eight-second
read budget, subsequent healthy reads, an active synthetic POST during another
stream's cancellation, a concurrent dead-connection burst, and twenty recovery
reads. Faults must reject, not resolve partial content or hit the watchdog.
Verify the server received the synthetic command exactly once. Recovery must
open a fresh connection and then reuse it for healthy reads.

`ConnectionRecoveryControls.java` in the native network lab can also be compiled
with the pinned OkHttp/Okio/Kotlin JVM dependencies and run against this fixture,
passing the certificate path. Its 32 controls exercise the actual helper's
allowlist, provider-listener preservation, unchanged deadlines/retry policy,
HTTP/2 recovery and active-command preservation. They do not replace the Expo
release-runtime controls or physical-device acceptance. Remove probe mappings,
installation and disposable keys after testing; keep bounded rollback evidence.
