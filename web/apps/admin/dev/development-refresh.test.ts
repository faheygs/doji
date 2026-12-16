// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { expect, it, vi } from 'vitest';

it('keeps root startup outside React refresh and session transport on the startup path', async () => {
  const cache = await mkdtemp(join(tmpdir(), 'doji-refresh-'));
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(Error('Unexpected external request'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: false,
      root: resolve('apps/admin'),
      mode: 'staging-local',
      envDir: false,
      cacheDir: cache,
      logLevel: 'silent',
      plugins: [react()],
      server: { middlewareMode: true, host: '127.0.0.1', watch: null, hmr: { port: 0 } },
      optimizeDeps: { noDiscovery: true },
    });
    const entry = await server.transformRequest('/dev/development-main.tsx');
    expect(entry?.code).toContain('createRoot');
    expect(entry?.code).toContain('/dev/development-transport.ts');
    expect(entry?.code).not.toContain('registerExportsForReactRefresh');
    expect(entry?.code).not.toContain('import.meta.hot.accept');
    for (const path of ['DevelopmentApp', 'ActiveDevelopmentWorkspace']) {
      const component = await server.transformRequest(`/dev/${path}.tsx`);
      expect(component?.code).toContain('registerExportsForReactRefresh');
      expect(component?.code).not.toContain('createRoot');
    }
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    await server?.close();
    fetch.mockRestore();
    await rm(cache, { recursive: true, force: true });
  }
}, 30000);
