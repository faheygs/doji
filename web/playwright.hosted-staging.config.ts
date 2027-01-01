import { defineConfig } from '@playwright/test';

// Exact package bytes, intercepted synthetic requests, no live provider access.
export default defineConfig({
  testDir: './tests/browser',
  testMatch: [
    'hosted-staging-release.spec.ts',
    'hosted-hr.spec.ts',
    'hosted-directory.spec.ts',
    'hosted-platform-health.spec.ts',
    'hosted-completion-health.spec.ts',
    'hosted-server-health.spec.ts',
    'hosted-gateway-health.spec.ts',
  ],
  workers: 1,
  use: { browserName: 'chromium', trace: 'off' },
  reporter: 'list',
});
