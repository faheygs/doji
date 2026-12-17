# Cleanup explanations and incident tracking — Staging

## Scope and installation

Owner approved Dev connected to Staging only, including failure/recovery tests.
Reviewed source base: `281e5a0ba8aa039b7e79856e7ff7198b808e7770`.
`platform_incidents_v1.sql` was qualified and installed disabled, then enabled in
`ohrcupagdoilkwhecict`. Existing public, identity, storage and progress function/grant
fingerprints were checked before and after. No member contracts, deletion rules,
queues, schedules, worker deployments, emails or production settings changed.

The existing serialized health capture supplies the extension; no new timer,
provider integration or browser polling. Five independent signals retain incidents.
Readiness/read failures require three consecutive observations; explicit cleanup
failures open immediately. Missing/stale evidence and deferred attempts never
confirm recovery. Changed occurrences are superseded, not recovered. A bounded
open-first history read returns up to 25 rows without deleting older history.

Cleanup shows the latest recorded stage/outcome, evidence holds and known claim or
retry eligibility. Pending items without a recorded blocking reason remain explicitly
unknown. These observations are not proof that every cleanup attempt was captured,
an exhaustive storage inventory, phone delivery, or a scheduled retry guarantee.

## Verification

- Isolated database tests: gates, permissions, source isolation, independent incidents,
  admission streaks, stale/replay fencing, deferred-versus-recovered, supersession,
  bounded claim/retry reads, protected evidence and retaining rollback passed.
- Live Staging rehearsal ran synthetic failure/recovery and fault-injection checks
  entirely inside a rolled-back transaction. No synthetic incidents or queue items
  from that rehearsal were committed.
- Live enabled capture returned ready details, zero unresolved incidents and a
  deferred cleanup receipt. Employee-login Dev displayed the actual two queued media
  items: one protected for review and one awaiting worker checks; no failed incident
  was fabricated from the deferred attempt.
- The open Dev Incidents tab advanced its source time from 14:47:44 to 14:48:44
  Mountain without refresh or navigation; the selected tab remained unchanged.
- Exact packaged Staging browser suite: ten tests passed, including automatic
  failure → unavailable → stale → recovery, permission denial, accessibility and
  preserving the selected tab. Five package tests passed, including byte stability
  across release IDs and emitted-module initialization.
- Shared MUI dependency grouping keeps the unchanged limits: 167.7 KiB sign-in,
  507.4 KiB total against 180/509 KiB caps. The retained production entry's grouping
  is unchanged. Full web check (729 tests), root typecheck and lint passed.

The real Dev tab is `http://127.0.0.1:4313/#/administration/health`. Its source files
were selectively updated only after matching the reviewed base. Hosted frontend
deployment is not included in this work; PR review and hosted qualification remain.
Synthetic packaged tests do not establish hosted parity on their own.

## Recovery and evidence

`platform_incidents_v1.rollback.sql` disables capture and drops only the new hook;
all incident/history tables remain. Existing progress/health capture continues.
An older frontend ignores the additive field; no member rollback is required.

Private pinned receipts and retaining SQL are stored outside source at
`C:\Users\gfahe\AppData\Local\Temp\doji-platform-incidents-20261217`:
`preflight.json`, `validated.json`, `installed.json`, `verification.json`, and
`retaining-rollback.sql`. Source, fixture and runner hashes bind installation to the
successful rehearsal. Provider responses and credentials are not committed.
