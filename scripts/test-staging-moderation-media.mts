import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildStagingModerationMedia, stagingMediaEntry } from './build-staging-moderation-media.mts';

test('media artifact contains only the worker and rejects non-Staging bindings/egress', async () => {
  const scratch = await mkdtemp(join(tmpdir(), 'doji-media-artifact-test-'));
  const previous = globalThis.fetch;
  globalThis.fetch = () => { throw Error('Unexpected network'); };
  try {
    const target = await buildStagingModerationMedia(join(scratch, 'package'));
    assert.deepEqual(await readdir(join(target, 'supabase/functions')), ['moderation-media']);
    const manifest = JSON.parse(await readFile(join(target, 'manifest.json'), 'utf8'));
    assert.equal(manifest.projectRef, 'ohrcupagdoilkwhecict');
    const install = new Function('Deno', 'Request', 'globalThis',
      stagingMediaEntry.replace("await import('./handler.ts');", ''));
    const settings = { SUPABASE_URL: 'https://ohrcupagdoilkwhecict.supabase.co' };
    const environment = { env: { get: () => settings.SUPABASE_URL } };
    let calls = 0;
    const isolated = { fetch: async (request: Request) => {
      assert.equal(request.redirect, 'error'); calls++; return new Response(null, { status: 204 });
    } };
    install(environment, Request, isolated);
    await isolated.fetch(new Request(`${settings.SUPABASE_URL}/rest/v1/rpc/claim_moderation_media_v1`));
    assert.equal(calls, 1);
    for (const url of ['https://tvixsmqxotuvyjqzmjla.supabase.co/storage/v1/object',
      'https://api.resend.com/emails', `${settings.SUPABASE_URL}/path#fragment`])
      assert.throws(() => isolated.fetch(new Request(url)), /destination rejected/);
    settings.SUPABASE_URL = 'https://tvixsmqxotuvyjqzmjla.supabase.co';
    assert.throws(() => install(environment, Request, isolated), /bindings rejected/);
  } finally { globalThis.fetch = previous; await rm(scratch, { recursive: true, force: true }); }
});
