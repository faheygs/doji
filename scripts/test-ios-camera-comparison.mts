import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, relative } from 'node:path';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import type { CameraComparisonPolicy } from '../plugins/ios-camera-comparison/policy.cts';
import type { PickerPatch } from '../plugins/ios-camera-comparison/pickerPatch.cts';
const require = createRequire(import.meta.url);
const {
  comparisonFor,
}: CameraComparisonPolicy = require('../plugins/ios-camera-comparison/policy.cts');
const patch: PickerPatch = require('../plugins/ios-camera-comparison/pickerPatch.cts');
const appConfig: import('../app.config.ts').MobileAppConfig = require('../app.config.ts');
const base = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
const env = {
  EAS_BUILD_PROFILE: 'preview',
  EAS_BUILD_PLATFORM: 'ios',
  DOJI_APP_VARIANT: 'staging',
  DOJI_STAGING_BUILD_NUMBER: '1',
  EXPO_PUBLIC_APP_ENV: 'staging',
  EXPO_PUBLIC_RELEASE_CHANNEL: 'staging',
  SENTRY_DISABLE_AUTO_UPLOAD: 'true',
  EXPO_PUBLIC_MEDIA_TRANSFORMS_ENABLED: 'false',
  EXPO_PUBLIC_STAGING_PUSH_ENABLED: 'false',
  EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED: 'false',
  EXPO_PUBLIC_SUPABASE_URL: 'https://ohrcupagdoilkwhecict.supabase.co',
  EXPO_PUBLIC_COMMAND_GATEWAY_URL: 'https://doji-orchestrator-staging.faheygs.workers.dev',
  EXPO_PUBLIC_SCALE_READ_URL: 'https://doji-orchestrator-staging.faheygs.workers.dev',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: `header.${Buffer.from(JSON.stringify({ role: 'anon', ref: 'ohrcupagdoilkwhecict' })).toString('base64url')}.signature`,
  EXPO_PUBLIC_SENTRY_DSN:
    'https://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@o123.ingest.us.sentry.io/4512328707342336',
  DOJI_IOS_CAMERA_COMPARISON: 'baseline',
};
const original = readFileSync(
  new URL('../node_modules/expo-image-picker/ios/ImagePickerModule.swift', import.meta.url),
  'utf8',
);
const extension = readFileSync(
  new URL(
    '../node_modules/expo-image-picker/ios/UIImagePickerControllerExtentsion.swift',
    import.meta.url,
  ),
  'utf8',
);
const probe = readFileSync(
  new URL('../plugins/ios-camera-comparison/DojiCameraProbe.swift', import.meta.url),
  'utf8',
);

function resolved(values: NodeJS.ProcessEnv) {
  const previous = process.env;
  try {
    process.env = values;
    return appConfig({
      config: structuredClone(base),
      projectRoot: process.cwd(),
      staticConfigPath: null,
      packageJsonPath: null,
    });
  } finally {
    process.env = previous;
  }
}

test('comparison is opt-in, Staging iOS only, and collection defaults off', () => {
  assert.equal(comparisonFor({}), undefined);
  for (const variant of ['baseline', 'candidate']) {
    assert.deepEqual(comparisonFor({ ...env, DOJI_IOS_CAMERA_COMPARISON: variant }), {
      variant,
      collection: 'off',
      until: 0,
    });
  }
  for (const overrides of [
    { DOJI_IOS_CAMERA_COMPARISON: 'unknown' },
    { EAS_BUILD_PLATFORM: 'android' },
    { DOJI_APP_VARIANT: 'production', EAS_BUILD_PROFILE: 'production' },
    { DOJI_APP_VARIANT: 'development', EAS_BUILD_PROFILE: 'development' },
    { EXPO_PUBLIC_APP_ENV: 'production' },
    { EXPO_PUBLIC_RELEASE_CHANNEL: 'production' },
    { SENTRY_DISABLE_AUTO_UPLOAD: undefined },
    { SENTRY_DISABLE_AUTO_UPLOAD: 'false' },
    { EXPO_PUBLIC_SUPABASE_URL: 'https://tvixsmqxotuvyjqzmjla.supabase.co' },
    { EXPO_PUBLIC_COMMAND_GATEWAY_URL: 'https://doji-orchestrator.faheygs.workers.dev' },
    { EXPO_PUBLIC_STAGING_PUSH_ENABLED: 'true' },
    { EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED: 'true' },
    { DOJI_IOS_CAMERA_MARKERS: 'yes' },
    { DOJI_IOS_CAMERA_MARKERS_UNTIL: 'tomorrow' },
  ])
    assert.throws(() => comparisonFor({ ...env, ...overrides }));
  assert.throws(() => comparisonFor({ DOJI_IOS_CAMERA_MARKERS: 'local' }));
});

test('future local collection requires a bounded absolute expiry, never remote profiling', () => {
  const now = Date.parse('2026-12-07T20:00:00Z');
  const local = { ...env, DOJI_IOS_CAMERA_MARKERS: 'local' };
  for (const until of ['', 'invalid', '2026-12-07T19:00:00Z', '2026-12-08T01:00:00Z'])
    assert.throws(() => comparisonFor({ ...local, DOJI_IOS_CAMERA_MARKERS_UNTIL: until }, now));
  assert.equal(
    comparisonFor({ ...local, DOJI_IOS_CAMERA_MARKERS_UNTIL: '2026-12-07T21:00:00Z' }, now)?.until,
    (now + 3600000) / 1000,
  );
});

test('direct-install comparison profiles resolve safely and retain matching native symbols', () => {
  type Profile = { extends?: string; env?: Record<string, string>; [key: string]: unknown };
  const profiles = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'))
    .build as Record<string, Profile>;
  function effective(name: string): Profile {
    const current = profiles[name]!;
    const parent = current.extends ? effective(current.extends) : {};
    return { ...parent, ...current, env: { ...parent.env, ...current.env } };
  }
  for (const variant of ['baseline', 'candidate']) {
    const name = `staging-camera-${variant}`;
    const profile = effective(name);
    assert.equal(profile.distribution, 'internal');
    assert.equal(profile.environment, 'preview');
    assert.equal(profile.developmentClient, undefined);
    assert.equal(profile.autoIncrement, false);
    assert.deepEqual(profile.ios, {
      resourceClass: 'm-medium',
      simulator: false,
      buildConfiguration: 'Release',
    });
    assert.deepEqual(profile.buildArtifactPaths, ['ios/build/*.app.dSYM.zip']);
    const values = { ...env, ...profile.env, EAS_BUILD_PROFILE: name };
    assert.deepEqual(comparisonFor(values), { variant, collection: 'off', until: 0 });
    const config = resolved(values);
    assert.equal(config.ios?.bundleIdentifier, 'com.doit.challengeapp.staging');
    assert.equal(config.ios?.buildNumber, variant === 'baseline' ? '54' : '55');
    assert.equal(config.extra?.dojiCameraComparison.variant, variant);
    assert.equal(config.updates?.enabled, false);
    for (const wrong of [undefined, variant === 'baseline' ? 'candidate' : 'baseline'])
      assert.throws(() => comparisonFor({ ...values, DOJI_IOS_CAMERA_COMPARISON: wrong }));
    assert.throws(() => comparisonFor({ ...values, EAS_BUILD_PLATFORM: 'android' }));
    assert.throws(() => comparisonFor({ ...values, DOJI_APP_VARIANT: 'production' }));
  }
  for (const name of ['development', 'preview', 'staging', 'production']) {
    assert.equal(effective(name).env?.DOJI_IOS_CAMERA_COMPARISON, undefined);
    assert.equal(effective(name).buildArtifactPaths, undefined);
  }
});

test('normal configuration is unchanged and both arms only add explicit experiment metadata', () => {
  assert.deepEqual(resolved({ DOJI_APP_VARIANT: 'production' }), base);
  const normal = resolved({ ...env, DOJI_IOS_CAMERA_COMPARISON: undefined });
  assert.equal(normal.extra?.dojiCameraComparison, undefined);
  assert.ok(!JSON.stringify(normal.plugins).includes('withIOSCameraComparison'));
  const a = resolved(env);
  const b = resolved({ ...env, DOJI_IOS_CAMERA_COMPARISON: 'candidate' });
  assert.equal(a.name, 'Doji Staging A');
  assert.equal(b.name, 'Doji Staging B');
  assert.deepEqual(a.ios, b.ios);
  assert.deepEqual(a.android, b.android);
  assert.equal(a.ios?.bundleIdentifier, 'com.doit.challengeapp.staging');
  assert.equal(a.updates?.enabled, false);
  assert.equal(a.extra?.dojiCameraComparison.collection, 'off');
  assert.equal(b.extra?.dojiCameraComparison.collection, 'off');
});

test('actual root bootstrap never initializes Sentry in either comparison arm', () => {
  const source = readFileSync(new URL('../app/_layout.tsx', import.meta.url), 'utf8').split(
    'import React,',
  )[0]!;
  const javascript = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  for (const comparison of [undefined, { variant: 'baseline' }, { variant: 'candidate' }]) {
    const calls: Record<string, unknown>[] = [];
    runInNewContext(javascript, {
      exports: {},
      __DEV__: false,
      process: { env: { EXPO_PUBLIC_SENTRY_DSN: 'synthetic' } },
      require(name: string) {
        if (name === '@sentry/react-native')
          return { init: (options: Record<string, unknown>) => calls.push(options) };
        if (name === 'expo-constants')
          return { expoConfig: { extra: { dojiCameraComparison: comparison } } };
        if (name.endsWith('releaseIdentity')) return { sentryReleaseIdentity: () => ({}) };
        if (name.endsWith('apiFailureTelemetry')) return { sanitizeApiFailureEvent: () => null };
        if (name.endsWith('pushRegistrationRecovery'))
          return { sanitizePushRecoveryLog: () => null };
        if (name.endsWith('sentryRuntimeFrames'))
          return { preserveHermesRuntimeFrames: (integrations: unknown[]) => integrations };
        throw Error('Unexpected bootstrap dependency');
      },
    });
    assert.equal(calls.length, comparison ? 0 : 1);
    if (!comparison) {
      assert.equal(calls[0]?.enabled, true);
      assert.equal(calls[0]?.tracesSampleRate, 0.02);
    }
  }
});

test('native patch has exact dependency guards and limits the candidate to non-editing camera', () => {
  const output = patch.instrumentPicker(original, probe);
  assert.match(output, /source == \.camera && !editing/);
  assert.match(output, /bundleIdentifier == "com.doit.challengeapp.staging"/);
  assert.match(output, /as\? String == "candidate"/);
  assert.match(output, /remaining = 40/);
  assert.match(output, /DojiCameraMarkers"\) as\? Bool == true/);
  assert.match(output, /Date\(\)\.timeIntervalSince1970 < deadline/);
  assert.doesNotMatch(probe, /Sentry|URLSession|UserDefaults|mediaInfo|caption|print\(/);
  assert.equal(output.split('picker.fixCannotMoveEditingBox()').length, 2);
  assert.match(output, /currentViewController.present\(picker, animated: true, completion: nil\)/);
  assert.throws(() => patch.instrumentPicker(original + '\n', probe), /hash/);
  assert.throws(() => patch.instrumentPicker(output, probe), /hash/);
});

test('prebuild patches only its isolated fixture, is idempotent and rejects contamination', () => {
  const directory = mkdtempSync(join(tmpdir(), 'doji-camera-comparison-'));
  const native = join(directory, 'node_modules/expo-image-picker/ios');
  const file = join(native, 'ImagePickerModule.swift');
  try {
    mkdirSync(native, { recursive: true });
    writeFileSync(join(native, '../package.json'), JSON.stringify({ version: '57.0.22' }));
    writeFileSync(file, original);
    writeFileSync(join(native, 'UIImagePickerControllerExtentsion.swift'), extension);
    patch.assertCleanPicker(directory);
    patch.patchPicker(directory);
    const first = readFileSync(file, 'utf8');
    patch.patchPicker(directory);
    assert.equal(readFileSync(file, 'utf8'), first);
    assert.throws(() => patch.assertCleanPicker(directory), /normal build/);
    writeFileSync(file, first + '\n// unknown');
    assert.throws(() => patch.patchPicker(directory), /Unknown picker edits/);
    writeFileSync(file, original);
    writeFileSync(join(native, 'UIImagePickerControllerExtentsion.swift'), extension + '\n');
    assert.throws(() => patch.patchPicker(directory), /workaround hash/);
    writeFileSync(join(native, '../package.json'), JSON.stringify({ version: '57.0.23' }));
    assert.throws(() => patch.patchPicker(directory), /57.0.22/);
    assert.equal(
      readFileSync(
        new URL('../node_modules/expo-image-picker/ios/ImagePickerModule.swift', import.meta.url),
        'utf8',
      ),
      original,
    );
  } finally {
    const owned = resolve(directory);
    assert.ok(!relative(resolve(tmpdir()), owned).startsWith('..'));
    assert.ok(owned.includes('doji-camera-comparison-'));
    rmSync(owned, { recursive: true, force: true });
  }
});

test('plugin validates identity/expiry and registers only iOS mods with markers off', async () => {
  const plugin =
    require('../plugins/withIOSCameraComparison.cts') as import('@expo/config-plugins').ConfigPlugin<
      import('../plugins/ios-camera-comparison/policy.cts').CameraComparison
    >;
  const options = comparisonFor(env)!;
  assert.throws(() =>
    plugin({ ...base, ios: { bundleIdentifier: 'com.doit.challengeapp' } }, options),
  );
  const config = { ...base, ios: { bundleIdentifier: 'com.doit.challengeapp.staging' } };
  assert.throws(() => plugin(config, { ...options, until: 123 }));
  assert.throws(() => plugin(config, { ...options, collection: 'local', until: 123 }));
  const {
    withStaticPlugin,
  }: typeof import('@expo/config-plugins') = require('@expo/config-plugins');
  const result = withStaticPlugin(config, {
    plugin: ['./plugins/withIOSCameraComparison', options],
    projectRoot: process.cwd(),
  }) as import('@expo/config-plugins').ExportedConfig;
  assert.equal(result.mods?.android, undefined);
  assert.ok(result.mods?.ios?.dangerous);
  const mod = result.mods?.ios?.infoPlist;
  assert.ok(mod);
  const output = await mod({
    ...result,
    modResults: {},
    modRequest: {},
    modRawConfig: {},
  } as Parameters<typeof mod>[0]);
  assert.equal(output.modResults.DojiCameraMarkers, false);
  assert.equal(output.modResults.DojiCameraMarkersUntil, 0);
  assert.equal(output.modResults.DojiCameraComparison, 'baseline');
});
