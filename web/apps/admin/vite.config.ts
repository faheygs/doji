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
    // Two safe compression passes keep Staging within its existing byte budget.
    // Preserve the retained entry's minifier and all deferred chunk boundaries.
    ...(mode === 'moderation-staging'
      ? { minify: 'terser' as const, terserOptions: { maxWorkers: 2, compress: { passes: 2 } } }
      : {}),
    ...(['connected', 'moderation-staging'].includes(mode)
      ? {
          outDir: `dist/${mode}`,
          rolldownOptions: {
            input: mode === 'connected' ? 'connected.html' : 'review.html',
            output: {
              codeSplitting: {
                groups: [
                  {
                    name: 'shared-ui',
                    test:
                      mode === 'moderation-staging'
                        ? /node_modules[\\/]/
                        : /node_modules\/(?:react(?:-dom)?\/|@emotion\/|@mui\/(?:system|utils|styled-engine|material)\/)/,
                    // Consolidate initial UI dependencies without eagerly loading route-only controls.
                    // Keep their dependency closure together to preserve initialization order.
                    ...(mode === 'moderation-staging'
                      ? { tags: ['$initial'], minShareCount: 1 }
                      : { minShareCount: 8 }),
                  },
                ],
              },
            },
          },
        }
      : {}),
  },
}));
