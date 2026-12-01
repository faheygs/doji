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
