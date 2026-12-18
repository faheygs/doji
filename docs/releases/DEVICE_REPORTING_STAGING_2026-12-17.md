# Device reporting: Staging qualification

## Scope and source

Owner-approved Staging device counts and photo upload/submission/feed checks,
based on reviewed main `64d4c86e65f094d4f92544251e1456a6c3696990`.
No production changes, native builds, emails or push sends. Existing Doji Dev
clients load the current bundle; this is not standalone release-binary acceptance.

The existing deployed `mobile-workflow-report` package is byte-identical to the
reviewed standalone Staging package. No Edge deployment was needed. The private
SQL and Edge capture gates are enabled. The new explicit `--report-workflows`
launcher option pins Staging; ordinary Dev and build profiles remain off.
Member functions, grants and policy fingerprints are unchanged.

Free capacity was checked before enabling: 17,159/500,000 Edge invocations,
0.169/5 GB egress and 0.068/0.5 GB database usage. No paid resource was opened.
The provider reported an ongoing intermittent API/Storage incident; this test
does not establish provider-wide availability or attribute unrelated failures.

## Device acceptance

The harmless photo fixture has an explicit two-account audience. Each participant
has an owned test grace window; the normal ten-minute server rule is unchanged.
The audience rows were added immediately after fixture creation when the lazy
assignment behavior was identified; the retained fixture now creates them in the
same transaction. Final database verification found two audience rows, two
participants and no unexpected participant.

| Check | iOS, owner phone | Android, API 36 emulator |
| --- | --- | --- |
| Offline Share reports upload failure and retains photo | Owner confirmed | Visually verified |
| Reconnect and explicit retry uploads/submits | Owner confirmed | Visually verified |
| Photo displays in feed | Owner confirmed | Visually verified |
| Exactly one completed photo post despite retry | Database verified | Database verified |
| Offline feed keeps prior photo; reconnect recovers | Not separately observed | Visually verified |
| Device read counts reach employee-login Dev | Verified | Verified |
| Upload/submission/feed-render counts reach Staging | Not yet received | Verified |

Completed posts were recorded at 01:29:15.824896 UTC (iOS) and
01:32:48.821369 UTC (Android), December 18. The first real read batches arrived
at 01:28:19 UTC and 01:30:20 UTC respectively and appeared in Platform Health.
Android's next natural foreground batch arrived at 01:45:23 UTC: upload started
twice, failed once and confirmed once; submission started/confirmed once and feed
rendered once. No limit was bypassed or synthetic count injected.
The already-open employee-login Dev Device reports view reconciled at 01:46:19 UTC
without a page reload or manual Refresh, showing all six matching Android outcome
rows (18 rows including reads). The iOS follow-up batch remains unreceived.
The owner subsequently accepted device testing as complete and requested PR/hosted
Staging verification, with no additional builds. That acceptance does not turn the
unreceived iOS batch or unobserved feed check into independently verified evidence.

## Verification and limits

- Six native reporting suites: 49 tests passed.
- Launcher/ingestion/employee-read tooling: 16 tests passed.
- Portal projection/health model: 12 tests passed.
- Isolated database suite passed all 291 migrations and the existing authorization,
  rate/replay, failure/recovery and retaining rollback checks.
- Root and separate web typechecks, root lint, source-size and hygiene passed.
- Exact-head PR CI and hosted enabled-count acceptance have not run for these changes.

Counts are optional and incomplete: memory-only observations expire after fifteen
minutes, with at most one foreground-triggered batch per fifteen minutes. No new
timer or automatic transport retry is added. Extended foreground use, app exits
or failed delivery may lose observations. These are not unique submissions,
success rates, authoritative receipts or proof that every member workflow works.

## Rollback and evidence

Restart ordinary Dev without `--report-workflows` to stop its collection. The
guarded qualification tool's `disable` mode turns off the Staging Edge gate and
private SQL setting without deleting retained counts. Do not change production,
member commands, permissions or provider credentials.

Private qualification receipts, original gate state, exact package comparison and
fixture SQL are retained outside Git in the owner's OS temporary evidence directory
`doji-device-reporting-20261217`. Fixture posts remain available for owner review.
