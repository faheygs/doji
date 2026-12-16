// Separate qualification artifact: never part of ordinary portal/backend rollout.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { reserveOutput } from './build-admin-staging.mts';

export const evidenceCleanupEntry = `const project = 'https://ohrcupagdoilkwhecict.supabase.co';
if (Deno.env.get('SUPABASE_URL') !== project || Deno.env.get('MODERATION_MEDIA_CLEANUP_ENABLED') !== 'true')
  throw Error('Staging evidence cleanup bindings rejected');
const upstream = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const request = new Request(input, init), url = new URL(request.url);
  if (url.origin !== project || url.username || url.password || url.hash)
    throw Error('Staging evidence cleanup destination rejected');
  return upstream(new Request(request, { redirect: 'error' }));
};
await import('./handler.ts');
`;

export async function buildStagingEvidenceCleanup(output: string) {
  const target = await reserveOutput(output);
  const { build } = await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
  const hashes: Record<string, string> = {};
  for (const name of ['run-data-maintenance', 'delete-account']) {
    const result = await build({
      absWorkingDir: resolve(import.meta.dirname, '..'),
      entryPoints: [`supabase/functions/${name}/index.ts`],
      bundle: true,
      format: 'esm',
      platform: 'neutral',
      target: 'esnext',
      external: ['https://esm.sh/@supabase/supabase-js@2', 'npm:*'],
      write: false,
      metafile: true,
    });
    assert.equal(result.outputFiles.length, 1);
    const code = result.outputFiles[0]!.text;
    assert.ok(
      result.metafile.inputs['supabase/functions/_shared/moderation-media-cleanup-client.ts'],
    );
    const directory = join(target, 'supabase/functions', name);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'handler.ts'), code, { flag: 'wx' });
    await writeFile(join(directory, 'index.ts'), evidenceCleanupEntry, { flag: 'wx' });
    hashes[name] = createHash('sha256').update(code).digest('hex');
  }
  await writeFile(
    join(target, 'supabase/config.toml'),
    'project_id = "doji-staging-evidence-cleanup"\n' +
      Object.keys(hashes)
        .map((name) => `[functions.${name}]\nverify_jwt = false\n`)
        .join(''),
    { flag: 'wx' },
  );
  await writeFile(
    join(target, 'manifest.json'),
    JSON.stringify(
      {
        projectRef: 'ohrcupagdoilkwhecict',
        handlers: hashes,
        entrySha256: createHash('sha256').update(evidenceCleanupEntry).digest('hex'),
        rollback:
          'Retain guarded handlers and SQL holds; never restore direct deletion while evidence exists.',
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
  return target;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.versions.node.split('.')[0], '24');
  assert.equal(process.argv.length, 3);
  console.log(await buildStagingEvidenceCleanup(process.argv[2]!));
}
