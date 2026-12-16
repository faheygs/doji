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
    ...(mode === 'connected'
      ? {
          outDir: 'dist/connected',
          rolldownOptions: {
            input: 'connected.html',
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: 'shared-ui',
                    test: /node_modules\/(?:react(?:-dom)?\/|@emotion\/|@mui\/(?:system|utils|styled-engine|material)\/)/,
                    // Consolidate frequently shared primitives, not route-only controls.
                    // Keep their dependency closure together to preserve initialization order.
                    minShareCount: 8,
                  },
                ],
              },
            },
          },
        }
      : {}),
    ...(mode === 'moderation-staging'
      ? { outDir: 'dist/moderation-staging', rolldownOptions: { input: 'review.html' } }
      : {}),
  },
}));
