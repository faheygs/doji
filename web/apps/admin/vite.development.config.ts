import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { stagingDevelopment } from './vite.staging.config.ts';
import { createDevelopmentProxy } from './dev/development-proxy.ts';
import { developmentToken } from './dev/development-config.ts';

export default defineConfig(({ command, isPreview, mode }) => {
  if (command !== 'serve' || isPreview || mode !== 'staging-local')
    throw Error('Development personas cannot be built or hosted.');
  const proxy = createDevelopmentProxy(developmentToken());
  return {
    envDir: false,
    // Public widget key only; never expose the verification secret or service credentials.
    define: {
      __DOJI_STAGING_SAFETY_SITE_KEY__: JSON.stringify(
        process.env.DOJI_STAGING_SAFETY_SITE_KEY ?? '0x4AAAAAAGicZEVEKlhs0n6i',
      ),
    },
    // The offline preview can run concurrently with this different module graph.
    cacheDir: 'node_modules/.vite-development',
    optimizeDeps: { entries: ['dev/development-main.tsx'] },
    plugins: [stagingDevelopment(fetch, proxy), react()],
    server: { host: '127.0.0.1', port: 4313, strictPort: true, cors: false },
  };
});
