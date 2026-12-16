# Local portal source recovery — December 3, 2026

## Source and boundaries

The previous portal checkout had extensive missing tracked and untracked files;
its running Vite process still held port 4313. The cause of the file loss is not
established. The remaining original files and other owner checkouts were preserved.

The permanent `D:/ChallengeApp/DoIt/portal-development` worktree starts from reviewed
main `e6d379668c4bcb775f5124cd2ac39e38dffa9fcb`, branch `codex/portal-recovery`.
Recorded source patches and surviving original files restored the redesign.
Historical shell commands, SQL installation and deployments were not replayed.
Newer main security changes were preserved; overlapping context documents and the
mobile reconciliation change were not overwritten by older source.

Dev uses `npm run dev:admin:staging`, fixed loopback port 4313 and the existing
private developer credential outside the repository. Only the verified stale
portal Vite process was replaced. No production, database, provider or member
state was changed, and no messages or cloud builds were sent.

## Verification and remaining work

- The connected entry and Vite configuration pass strict TypeScript checks.
- Its local import graph has no missing imports or parse errors.
- Four focused suites passed: 26 assertions covering connected data boundaries,
  report queues, destinations and review presentation.
- The broader Dev suite has 69 passing assertions, one overview-link assertion
  failure and one offline-preview import failure. Full web typechecking also
  exposes incomplete offline-design recovery. These are unresolved, not waived.
- Vite starts successfully with the real connected entry. Chrome automation's
  initial cross-site navigation receives the intended 403; direct owner navigation
  and authenticated visual verification are pending.

This is a local recovery checkpoint, not merge/deployment readiness or complete
workflow acceptance. Retain the original checkout and private reconstruction
evidence until full reconciliation is complete. The recovery scripts and evidence
are outside the repository under the OS temporary directory; they must not be
committed because historical tool records can contain private operational details.

## December 4 validation follow-up

The offline-preview recovery errors above are resolved locally: duplicate component
definitions and stray JSX were removed, per-hire setup and report-action draft state
were reconnected, and unsupported Typography system props moved to MUI `sx`.
Regression expectations now match documented escalation actions, hash navigation,
and the shared grid's loading/empty-state slots. No preview source was excluded
from checking or substituted for connected Staging reads.

Full web typechecking (including the public site), web lint, all 90 web test files
(498 tests), source-size, repository hygiene and diff whitespace checks passed.
Provider regressions cover per-person state, batched updates, draft separation and
reset. The connected-Dev import-boundary test confirms offline fixture state stays
outside its graph. These are local checks, not hosted parity, deployment or complete
workflow acceptance. Production, database contracts and Staging data were unchanged.
