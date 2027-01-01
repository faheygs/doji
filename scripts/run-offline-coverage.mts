// Explicit allowlist only. Do not glob scripts/test-*: some are hosted or mutate
// local databases. The preload also rejects accidental real network requests.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const files = [
  'coverage-policy.test.mts',
  'test-workflow-review-boundaries.mts',
  'test-workflow-event-boundaries.mts',
  'test-workflow-contract-boundaries.mts',
  'test-employee-http.mts',
  'test-employee-browser-transport.mts',
  'test-employee-session-store-boundaries.mts',
  'test-employee-admission.mts',
  'test-employee-timing.mts',
  'test-employee-application-adapter.mts',
  'test-employee-moderation-adapter.mts',
  'test-employee-moderation-package.mts',
  'test-employee-moderation-recovery.mts',
  'test-employee-recovery-application.mts',
  'test-employee-recovery-package.mts',
  'test-employee-history-adapter.mts',
  'test-employee-resources.mts',
  'test-employee-access-runtime.mts',
  'test-employee-hr-runtime.mts',
  'test-employee-directory-runtime.mts',
  'test-employee-proxy.mts',
  'test-admin-staging-build.mts',
  'test-staging-edge.mts',
  'test-admin-release.mts',
  'test-admin-release-ci.mts',
  'test-admin-development-sql.mts',
  'test-admin-development-runtime.mts',
  'test-employee-health.mts',
  'test-employee-health-events.mts',
  'test-health-collector-sidecar.mts',
  'test-monitor-history.mts',
  'test-mobile-workflow-report.mts',
  'test-employee-monitor-history.mts',
  'test-employee-mobile-workflows.mts',
  'test-submission-history-read.mts',
  'test-submission-reporting-package.mts',
  'test-account-history-read.mts',
  'test-employee-health-summary.mts',
  'test-workos-session-reader.mts',
  'test-workos-employee-provider.mts',
  'test-portal-identity-verifier.mts',
  'test-employee-setup-return.mts',
  'test-business-http.mts',
  'test-business-proxy.mts',
  'test-business-admission.mts',
  'test-business-runtime.mts',
  'test-business-privacy-operator.mts',
  'test-business-mfa.mts',
  'test-business-mfa-browser.mts',
  'test-business-identity-artifact.mts',
  'test-business-journey.mts',
  'test-business-email-message.mts',
  'test-business-email-theme.mts',
  'test-email-theme-shared.mts',
  'test-business-mail-dispatch.mts',
  'test-business-mail-hosted.mts',
  'test-business-edge-globals.mts',
  'test-business-owned-auth.mts',
  'test-business-owned-guard-adapter.mts',
  'test-business-owned-http.mts',
  'test-business-owned-recovery-email.mts',
  'test-business-owned-reset-storage.mts',
  'test-business-owned-reset.mts',
  'test-business-owned-runtime.mts',
  'test-restricted-portal-sql.mts',
  'test-portal-registration-boundaries.mts',
  'test-employee-storage-boundaries.mts',
  'test-business-identity-boundaries.mts',
  'test-business-contracts.mts',
  'test-employee-contracts.mts',
  'test-employee-runtime-boundaries.mts',
  'test-business-application-client.mts',
  'test-business-realtime.mts',
  'test-business-client-boundaries.mts',
  'test-admin-client-boundaries.mts',
  'test-admin-health-boundaries.mts',
];
let failed = false;
const results = [];
for (const file of files) {
  const result = spawnSync(
    process.execPath,
    ['--import', './scripts/coverage-node-hook.mts', `scripts/${file}`],
    {
      cwd: path.resolve(import.meta.dirname, '..'),
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  results.push({
    file,
    status: result.status,
    signal: result.signal || null,
    error: result.error?.message || null,
    // Keep bounded synthetic diagnostics even when the enclosing console is truncated.
    // Do not retry or turn a failed subprocess into a passing stage.
    failureOutput:
      result.status === 0 ? null : `${result.stdout || ''}\n${result.stderr || ''}`.slice(-24000),
  });
  if (result.status !== 0) failed = true;
}
const output = path.resolve(import.meta.dirname, '../test-results/coverage/current');
mkdirSync(output, { recursive: true });
writeFileSync(path.join(output, 'offline-results.json'), JSON.stringify(results, null, 2) + '\n');
process.exitCode = failed ? 1 : 0;
