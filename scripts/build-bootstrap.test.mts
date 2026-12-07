import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { assertBootstrapCurrent, compileBootstrap, verifyBootstrap } from './build-bootstrap.mts';
// The existing strict-tooling CI entry point owns mobile packaging and source gates.
import './test-mobile-variants.mts';
import './test-mobile-candidate.mts';
import './test-mobile-dev.mts';
import './test-ios-camera-comparison.mts';

test('staging icon matches its maintained deterministic generator', () => {
  const result = spawnSync(process.execPath, ['scripts/mobile-staging-icon.mts'], {
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.equal(result.status, 0, result.stderr);
});

test('every EAS profile pins Node 24 for both native platforms', () => {
  const config = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8')) as {
    build: Record<string, { node?: string; android?: { node?: string }; ios?: { node?: string } }>;
  };
  for (const [name, profile] of Object.entries(config.build)) {
    assert.equal(profile.node, '24.18.0', name);
    for (const platform of ['android', 'ios'] as const) {
      assert.equal(profile[platform]?.node ?? profile.node, '24.18.0', `${name}/${platform}`);
    }
  }
});

test('mobile source archive retains the typed Babel config and diagnostic plugins', () => {
  const ignore = readFileSync(new URL('../.easignore', import.meta.url), 'utf8');
  for (const file of [
    'babel.config.cts',
    'plugins/withAndroidReadDiagnostics.cts',
    'plugins/mobileEnvironment.cts',
    'plugins/withIOSCameraComparison.cts',
    'plugins/ios-camera-comparison/policy.cts',
    'plugins/ios-camera-comparison/pickerPatch.cts',
    'plugins/ios-camera-comparison/DojiCameraProbe.swift',
    'app.config.ts',
    'plugins/android-read-diagnostics/expoClientPatch.cts',
    'plugins/android-read-diagnostics/fetchBodyRepair.cts',
    'plugins/android-read-diagnostics/DojiReadConnectionRecovery.java',
    'scripts/verify-build-env.mjs',
  ]) {
    assert.ok(ignore.split(/\r?\n/).includes(`!/${file}`), `Mobile archive omits ${file}`);
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `Missing ${file}`);
  }
  assert.ok(!ignore.includes('!/babel.config.js'));
});

test('only exact compiler output qualifies as the preinstall artifact', () => {
  const source = 'const profile: string = "local"; console.log(profile);';
  const output = compileBootstrap(source);
  assert.doesNotMatch(output, /profile: string/);
  assertBootstrapCurrent(source, output);
  assert.throws(
    () => assertBootstrapCurrent(source, output + '\n'),
    /Bootstrap drift|bootstrap drift/,
  );
  assert.throws(
    () => assertBootstrapCurrent(source + '\nconsole.log("changed");', output),
    /bootstrap drift/,
  );
  assert.equal(verifyBootstrap(), 'scripts/verify-build-env.mjs');
});
const production: NodeJS.ProcessEnv = {
  EAS_BUILD_PROFILE: 'production',
  EXPO_PUBLIC_APP_ENV: 'production',
  EXPO_PUBLIC_RELEASE_CHANNEL: 'production',
  EXPO_PUBLIC_SUPABASE_URL: 'https://tvixsmqxotuvyjqzmjla.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'synthetic-public',
  EXPO_PUBLIC_SENTRY_DSN: 'synthetic-dsn',
  EXPO_PUBLIC_COMMAND_GATEWAY_URL: 'https://doji-orchestrator.faheygs.workers.dev',
  EXPO_PUBLIC_SCALE_READ_URL: 'https://doji-orchestrator.faheygs.workers.dev',
  EXPO_PUBLIC_MEDIA_TRANSFORMS_ENABLED: 'true',
  SENTRY_AUTH_TOKEN: 'synthetic-secret-not-a-token',
};
function run(environment: NodeJS.ProcessEnv) {
  const result = spawnSync(process.execPath, ['scripts/verify-build-env.mjs'], {
    encoding: 'utf8',
    env: { SystemRoot: process.env.SystemRoot, ...environment },
    timeout: 5000,
  });
  if (result.error) throw result.error;
  assert.doesNotMatch(result.stdout + result.stderr, /synthetic-secret-not-a-token/);
  return result;
}
test('emitted bootstrap executes without dependencies and preserves environment gates', () => {
  assert.equal(run({}).status, 0);
  assert.equal(run({ EAS_BUILD_PROFILE: 'preview' }).status, 1);
  assert.equal(run(production).status, 0);
  for (const [name, value] of [
    ['EXPO_PUBLIC_SUPABASE_ANON_KEY', ''],
    ['EXPO_PUBLIC_API_URL', 'retired'],
    ['EXPO_PUBLIC_APP_ENV', 'development'],
    ['EXPO_PUBLIC_RELEASE_CHANNEL', ''],
    ['EXPO_PUBLIC_RELEASE_CHANNEL', 'staging'],
    ['EXPO_PUBLIC_MEDIA_TRANSFORMS_ENABLED', 'false'],
    ['EXPO_PUBLIC_SUPABASE_URL', 'https://wrong.invalid'],
    ['EXPO_PUBLIC_SUPABASE_URL', 'not a url'],
    ['EXPO_PUBLIC_COMMAND_GATEWAY_URL', 'http://doji-orchestrator.faheygs.workers.dev'],
    ['EXPO_PUBLIC_SCALE_READ_URL', 'https://wrong.invalid'],
    ['EXPO_PUBLIC_SCALE_READ_URL', 'not a url'],
  ] as const) {
    const result = run({ ...production, [name]: value });
    assert.equal(result.status, 1, name);
    assert.match(result.stderr, /Unsafe production build environment/);
    assert.ok(result.stderr.includes(name));
  }
});

test('enabled reporting rejects mixed bindings even outside the production profile', () => {
  const staging = {
    EAS_BUILD_PROFILE: 'preview',
    DOJI_STAGING_BUILD_NUMBER: '1',
    EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED: 'true',
    EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT: 'staging',
    EXPO_PUBLIC_APP_ENV: 'staging',
    EXPO_PUBLIC_SUPABASE_URL: 'https://ohrcupagdoilkwhecict.supabase.co',
    EXPO_PUBLIC_COMMAND_GATEWAY_URL: 'https://doji-orchestrator-staging.faheygs.workers.dev',
    EXPO_PUBLIC_SCALE_READ_URL: 'https://doji-orchestrator-staging.faheygs.workers.dev',
    EXPO_PUBLIC_SUPABASE_ANON_KEY: `header.${Buffer.from(JSON.stringify({ role: 'anon', ref: 'ohrcupagdoilkwhecict' })).toString('base64url')}.synthetic`,
    EXPO_PUBLIC_SENTRY_DSN:
      'https://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@o123.ingest.us.sentry.io/4512328707342336',
    EXPO_PUBLIC_MEDIA_TRANSFORMS_ENABLED: 'false',
    SENTRY_AUTH_TOKEN: 'synthetic-secret-not-a-token',
  };
  assert.equal(run(staging).status, 0);
  const missingUploadToken = run({ ...staging, SENTRY_AUTH_TOKEN: '' });
  assert.equal(missingUploadToken.status, 1);
  assert.match(missingUploadToken.stderr, /SENTRY_AUTH_TOKEN/);
  assert.equal(
    run({
      ...production,
      EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED: 'true',
      EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT: 'production',
    }).status,
    0,
  );
  for (const [name, value] of [
    ['EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT', ''],
    ['EXPO_PUBLIC_WORKFLOW_REPORTING_ENVIRONMENT', 'production'],
    ['EXPO_PUBLIC_APP_ENV', 'preview'],
    ['EXPO_PUBLIC_SUPABASE_URL', production.EXPO_PUBLIC_SUPABASE_URL],
    ['EXPO_PUBLIC_COMMAND_GATEWAY_URL', production.EXPO_PUBLIC_COMMAND_GATEWAY_URL],
    ['EXPO_PUBLIC_SCALE_READ_URL', production.EXPO_PUBLIC_SCALE_READ_URL],
    ['EXPO_PUBLIC_SCALE_READ_URL', ''],
    ['EXPO_PUBLIC_SUPABASE_URL', staging.EXPO_PUBLIC_SUPABASE_URL + '/extra'],
    ['EXPO_PUBLIC_COMMAND_GATEWAY_URL', staging.EXPO_PUBLIC_COMMAND_GATEWAY_URL + '?key=private'],
  ]) {
    const result = run({ ...staging, [name!]: value });
    assert.equal(result.status, 1, name);
    assert.match(result.stderr, /Unsafe (mobile reporting|staging build) environment/);
    assert.doesNotMatch(result.stderr, /key=private/);
  }
  assert.equal(
    run({ EAS_BUILD_PROFILE: 'preview', EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED: 'false' }).status,
    1,
  );
});
