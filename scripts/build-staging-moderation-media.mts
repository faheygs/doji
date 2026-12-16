// Packages only the separately approved Staging media worker; never deploys it.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { reserveOutput } from './build-admin-staging.mts';

export const stagingMediaEntry = `const project = 'https://ohrcupagdoilkwhecict.supabase.co';
if (Deno.env.get('SUPABASE_URL') !== project)
  throw Error('Staging media bindings rejected');
const upstream = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const request = new Request(input, init), url = new URL(request.url);
  if (url.origin !== project || url.username || url.password || url.hash)
    throw Error('Staging media destination rejected');
  return upstream(new Request(request, { redirect: 'error' }));
};
await import('./handler.ts');
`;

export async function buildStagingModerationMedia(output: string) {
  const target = await reserveOutput(output);
  const { build } = await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
  const result = await build({
    absWorkingDir: resolve(import.meta.dirname, '..'),
    entryPoints: ['supabase/functions/moderation-media/index.ts'],
    bundle: true, format: 'esm', platform: 'neutral', target: 'esnext',
    external: ['npm:*'], write: false, metafile: true,
  });
  assert.equal(result.outputFiles.length, 1);
  assert.ok(result.metafile.inputs['supabase/functions/_shared/moderation-media-storage.ts']);
  const code = result.outputFiles[0]!.text;
  const directory = join(target, 'supabase/functions/moderation-media');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'handler.ts'), code, { flag: 'wx' });
  await writeFile(join(directory, 'index.ts'), stagingMediaEntry, { flag: 'wx' });
  await writeFile(join(target, 'supabase/config.toml'),
    'project_id = "doji-staging-moderation-media"\n[functions.moderation-media]\nverify_jwt = false\n',
    { flag: 'wx' });
  await writeFile(join(target, 'manifest.json'), JSON.stringify({
    projectRef: 'ohrcupagdoilkwhecict',
    handlerSha256: createHash('sha256').update(code).digest('hex'),
    entrySha256: createHash('sha256').update(stagingMediaEntry).digest('hex'),
    rollback: 'Disable delivery, recovery and MODERATION_MEDIA_ENABLED; retain evidence, jobs and access fences.',
  }, null, 2) + '\n', { flag: 'wx' });
  return target;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.versions.node.split('.')[0], '24');
  assert.equal(process.argv.length, 3);
  console.log(await buildStagingModerationMedia(process.argv[2]!));
}
