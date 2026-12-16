import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildStagingEvidenceCleanup,
  evidenceCleanupEntry,
} from './build-staging-evidence-cleanup.mts';

test('guarded cleanup artifact cannot fall back to legacy deletion or leave Staging', async () => {
  const scratch = await mkdtemp(join(tmpdir(), 'doji-evidence-cleanup-test-'));
  const previous = globalThis.fetch;
  globalThis.fetch = () => {
    throw Error('Unexpected network request');
  };
  try {
    const target = await buildStagingEvidenceCleanup(join(scratch, 'package'));
    assert.deepEqual((await readdir(join(target, 'supabase/functions'))).sort(), [
      'delete-account',
      'run-data-maintenance',
    ]);
    assert.equal(
      JSON.parse(await readFile(join(target, 'manifest.json'), 'utf8')).projectRef,
      'ohrcupagdoilkwhecict',
    );
    const install = new Function(
      'Deno',
      'Request',
      'globalThis',
      evidenceCleanupEntry.replace("await import('./handler.ts');", ''),
    );
    const settings: Record<string, string> = {
      SUPABASE_URL: 'https://ohrcupagdoilkwhecict.supabase.co',
      MODERATION_MEDIA_CLEANUP_ENABLED: 'true',
    };
    let sent = 0;
    const isolated = {
      fetch: async (request: Request) => {
        assert.equal(request.redirect, 'error');
        sent++;
        return new Response(null, { status: 204 });
      },
    };
    install({ env: { get: (name: string) => settings[name] } }, Request, isolated);
    await isolated.fetch(new Request(`${settings.SUPABASE_URL}/storage/v1/object/post-media`));
    assert.equal(sent, 1);
    for (const url of [
      'https://tvixsmqxotuvyjqzmjla.supabase.co/storage/v1/object',
      'https://api.resend.com/emails',
    ])
      assert.throws(() => isolated.fetch(new Request(url)), /destination rejected/);
    settings.MODERATION_MEDIA_CLEANUP_ENABLED = 'false';
    assert.throws(
      () => install({ env: { get: (name: string) => settings[name] } }, Request, isolated),
      /bindings rejected/,
    );
  } finally {
    globalThis.fetch = previous;
    await rm(scratch, { recursive: true, force: true });
  }
});
