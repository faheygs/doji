import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => ({
  base: ['connected', 'moderation-staging'].includes(mode) ? '/react-admin/20261009b/' : '/',
  plugins: [react()],
  // Keep chunk contents independent of the release SHA; HTML still pins the
  // absolute release directory, while deferred assets resolve beside their importer.
  ...(['connected', 'moderation-staging'].includes(mode)
    ? {
        experimental: {
          renderBuiltUrl: (_file: string, { hostType }: { hostType: string }) => ({
            relative: hostType !== 'html',
          }),
        },
      }
    : {}),
  build: {
    sourcemap: false,
    // Safe compression passes keep Staging within its existing byte budget.
    // Preserve the retained entry's minifier and all deferred chunk boundaries.
    ...(mode === 'moderation-staging'
      ? { minify: 'terser' as const, terserOptions: { maxWorkers: 2, compress: { passes: 3 } } }
      : {}),
    ...(['connected', 'moderation-staging'].includes(mode)
      ? {
          outDir: `dist/${mode}`,
          rolldownOptions: {
            input: mode === 'connected' ? 'connected.html' : 'review.html',
            output: {
              // Compact the final generated chunks too, without changing the
              // retained entry, browser target or deferred import graph.
              ...(mode === 'moderation-staging' ? { minify: true } : {}),
              codeSplitting: {
                groups: [
                  {
                    name: 'shared-ui',
                    // Claim the complete eager graph first so deferred adapters cannot
                    // pull shared validators into a command chunk imported by sign-in.
                    ...(mode === 'moderation-staging'
                      ? { tags: ['$initial'], minShareCount: 1, priority: 10 }
                      : {
                          test: /node_modules\/(?:react(?:-dom)?\/|@emotion\/|@mui\/(?:system|utils|styled-engine|material)\/)/,
                          minShareCount: 8,
                        }),
                  },
                  ...(mode === 'moderation-staging' ? [{
                    name: 'employee-commands',
                    // These small adapters share an authenticated workspace. Keep
                    // their recursive dependencies and all feature gates intact.
                    test: /portal-data[\\/]src[\\/](?:announcement-command|announcements|decision-recovery|employee-access|privacy-command|privacy-data|privacy-record|privacy-create|safety-report|safety-target)\.ts$/,
                    priority: 0,
                  }] : []),
                ],
              },
            },
          },
        }
      : {}),
  },
}));
