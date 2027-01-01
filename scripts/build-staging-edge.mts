import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { reserveOutput } from './build-admin-staging.mts';

export const stagingFunctions = Object.freeze([
  'orchestrate-doji',
  'schedule-daily-challenge',
  'run-data-maintenance',
  'operational-health',
  'relay-domain-events',
  'fanout-doji-push',
  'realtime-token',
  'send-admin-email',
]);

// Mobile reporting is independently released, never part of the ordinary backend upload.
export async function buildMobileWorkflowStagingEdge(output: string) {
  const target = await reserveOutput(output);
  const { build } = await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
  const result = await build({
    absWorkingDir: resolve(import.meta.dirname, '..'),
    entryPoints: ['supabase/functions/mobile-workflow-report/index.ts'],
    bundle: true, format: 'esm', platform: 'neutral', target: 'esnext',
    external: ['https://esm.sh/@supabase/supabase-js@2'], write: false, metafile: true,
  });
  assert.equal(result.outputFiles.length, 1);
  const code = result.outputFiles[0]!.text;
  const functions = join(target, 'supabase/functions/mobile-workflow-report');
  await mkdir(functions, { recursive: true });
  await writeFile(join(functions, 'handler.ts'), code, { flag: 'wx' });
  await writeFile(join(functions, 'index.ts'), `const project = 'https://ohrcupagdoilkwhecict.supabase.co';
if (Deno.env.get('DOJI_ENVIRONMENT') !== 'staging' || Deno.env.get('SUPABASE_URL') !== project)
  throw Error('Staging telemetry bindings rejected');
const upstream = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const request = new Request(input, init), url = new URL(request.url);
  if (url.origin !== project || url.username || url.password || url.search || url.hash
    || !(request.method === 'GET' && url.pathname === '/auth/v1/user'
      || request.method === 'POST' && ['/rest/v1/rpc/record_mobile_workflow_counts_v1',
        '/rest/v1/rpc/record_submission_report_v2'].includes(url.pathname)))
    throw Error('Staging telemetry destination rejected');
  return upstream(request, { redirect: 'error' });
};
await import('./handler.ts');
`, { flag: 'wx' });
  await writeFile(join(target, 'supabase/config.toml'),
    'project_id = "doji-staging-mobile-observations"\n[functions.mobile-workflow-report]\nverify_jwt = false\n', { flag: 'wx' });
  await writeFile(join(target, 'manifest.json'), JSON.stringify({ projectRef: 'ohrcupagdoilkwhecict',
    function: 'mobile-workflow-report', gates: 'disabled-until-qualified',
    sha256: createHash('sha256').update(code).digest('hex'), inputs: Object.keys(result.metafile.inputs).sort(),
  }, null, 2) + '\n', { flag: 'wx' });
  return target;
}

// Separate artifact: ordinary backend packaging must not redeploy local impersonation.
export async function buildAdminDevelopmentEdge(output: string) {
  const target = await reserveOutput(output);
  const { build } = await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
  const result = await build({
    absWorkingDir: resolve(import.meta.dirname, '..'),
    entryPoints: ['supabase/functions/admin-development/index.ts'],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'esnext',
    external: ['npm:pg@8.16.3', 'npm:ably@2.26.0'],
    write: false,
    metafile: true,
  });
  assert.equal(result.outputFiles.length, 1);
  const code = result.outputFiles[0]!.text;
  assert.ok(code.includes('ADMIN_DEVELOPMENT_RESOURCES_ENABLED'));
  const functions = join(target, 'supabase/functions/admin-development');
  await mkdir(functions, { recursive: true });
  await writeFile(join(functions, 'index.ts'), code, { flag: 'wx' });
  await writeFile(
    join(target, 'supabase/config.toml'),
    'project_id = "doji-staging-development"\n[functions.admin-development]\nverify_jwt = false\n',
    { flag: 'wx' },
  );
  await writeFile(
    join(target, 'manifest.json'),
    JSON.stringify(
      {
        projectRef: 'ohrcupagdoilkwhecict',
        function: 'admin-development',
        sha256: createHash('sha256').update(code).digest('hex'),
        inputs: Object.keys(result.metafile.inputs).sort(),
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
  return target;
}

export async function buildStagingEdge(output: string) {
  const target = await reserveOutput(output);
  const source = resolve(import.meta.dirname, '../supabase/functions');
  const functions = join(target, 'supabase/functions');
  await mkdir(functions, { recursive: true });
  await cp(join(source, '_shared'), join(functions, '_shared'), { recursive: true });
  await cp(join(source, 'deno.d.ts'), join(functions, 'deno.d.ts'));
  const hashes: Record<string, string> = {};
  for (const name of stagingFunctions) {
    const handler = await readFile(join(source, name, 'index.ts'), 'utf8');
    hashes[name] = createHash('sha256').update(handler).digest('hex');
    await mkdir(join(functions, name));
    for (const file of await readdir(join(source, name))) {
      if (file === 'index.ts') continue;
      assert.match(file, /^[\w-]+\.ts$/, 'Unexpected function dependency.');
      await cp(join(source, name, file), join(functions, name, file));
    }
    await writeFile(join(functions, name, 'handler.ts'), handler, { flag: 'wx' });
    await writeFile(
      join(functions, name, 'index.ts'),
      `import { stagingFetch${name === 'relay-domain-events' ? '' : ', stagingEmailPolicy'} } from '../_shared/staging-egress.ts';
${name === 'relay-domain-events' ? "import { stagingPushPolicy } from '../_shared/staging-push-egress.ts';" : ''}
globalThis.fetch = stagingFetch({
  projectUrl: Deno.env.get('SUPABASE_URL'),
  orchestratorUrl: Deno.env.get('DOJI_ORCHESTRATOR_URL'),
  ablyKey: Deno.env.get('ABLY_API_KEY'),
  push: ${name === 'relay-domain-events' ? 'stagingPushPolicy((name) => Deno.env.get(name))' : 'undefined'},
  sentryMonitorToken: ${name === 'operational-health' ? "Deno.env.get('SENTRY_MONITOR_HISTORY_ENABLED') === 'true' ? Deno.env.get('STAGING_SENTRY_MONITOR_READ_TOKEN') : undefined" : 'undefined'},
  healthLogsToken: ${name === 'operational-health' ? "Deno.env.get('SERVER_HEALTH_ENABLED') === 'true' ? Deno.env.get('STAGING_HEALTH_LOGS_READ_TOKEN') : undefined" : 'undefined'},
  gatewayHealthToken: ${name === 'operational-health' ? "Deno.env.get('GATEWAY_HEALTH_ENABLED') === 'true' ? Deno.env.get('STAGING_GATEWAY_HEALTH_READ_TOKEN') : undefined" : 'undefined'},
  requestInvestigationToken: ${name === 'operational-health' ? "Deno.env.get('REQUEST_INVESTIGATION_ENABLED') === 'true' ? Deno.env.get('STAGING_REQUEST_INVESTIGATION_READ_TOKEN') : undefined" : 'undefined'},
  email: ${name === 'relay-domain-events' ? 'undefined' : `Deno.env.get('STAGING_EMAIL_ENABLED') === 'true'
    ? stagingEmailPolicy(Deno.env.get('STAGING_RESEND_API_KEY'),
        Deno.env.get('ADMIN_FROM_EMAIL'), Deno.env.get('STAGING_EMAIL_RECIPIENTS'))
    : undefined`},
}, globalThis.fetch);
await import('./handler.ts');
`,
      { flag: 'wx' },
    );
  }
  await writeFile(
    join(target, 'supabase/config.toml'),
    'project_id = "doji-staging-backend"\n\n' +
      stagingFunctions.map((name) => `[functions.${name}]\nverify_jwt = false\n`).join('\n'),
    { flag: 'wx' },
  );
  await writeFile(
    join(target, 'manifest.json'),
    JSON.stringify(
      {
        projectRef: 'ohrcupagdoilkwhecict',
        functions: hashes,
        egressSha256: createHash('sha256')
          .update(await readFile(join(source, '_shared/staging-egress.ts')))
          .digest('hex'),
        pushEgressSha256: createHash('sha256')
          .update(await readFile(join(source, '_shared/staging-push-egress.ts')))
          .digest('hex'),
        realDelivery: 'denied-unless-approved-test-email-or-relay-push-device',
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
  return target;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.versions.node.split('.')[0], '24', 'Node 24 is required.');
  assert.equal(
    process.argv.length,
    3,
    'Usage: node scripts/build-staging-edge.mts <new absolute directory outside repo>',
  );
  console.log(await buildStagingEdge(process.argv[2]!));
}
