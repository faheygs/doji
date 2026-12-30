import { readFileSync } from 'node:fs';
import { transformSync } from '@babel/core';
import type { Client, Event, Integration } from '@sentry/core';
import { hermesRuntimeFrameExtra, preserveHermesRuntimeFrames } from '../../lib/sentryRuntimeFrames';

const originalEnvironment = process.env.EXPO_PUBLIC_APP_ENV;
beforeEach(() => { process.env.EXPO_PUBLIC_APP_ENV = 'staging'; });
afterEach(() => {
  if (originalEnvironment === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
  else process.env.EXPO_PUBLIC_APP_ENV = originalEnvironment;
});

// Execute the installed SDK implementation, not an imitation of its Expo rewrite.
function sdkRewrite(platform: 'ios' | 'android'): Integration {
  const filename = require.resolve('@sentry/react-native/dist/js/integrations/rewriteframes');
  const code = transformSync(readFileSync(filename, 'utf8'), {
    filename, babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
  })!.code!;
  const module = { exports: {} as { createReactNativeRewriteFrames: () => Integration } };
  const imports: Record<string, unknown> = {
    '@sentry/core': jest.requireActual('@sentry/core'),
    'react-native': { Platform: { OS: platform } },
    '../utils/environment': { isExpo: () => true, isHermesEnabled: () => true },
  };
  new Function('module', 'exports', 'require', code)(module, module.exports, (name: string) => {
    if (!(name in imports)) throw Error(`Unexpected SDK import: ${name}`);
    return imports[name];
  });
  return module.exports.createReactNativeRewriteFrames();
}

function event(): Event {
  return { exception: { values: [{ stacktrace: { frames: [
    { filename: 'address at InternalBytecode.js', function: 'tryCallOne', lineno: 1, colno: 1296 },
    { filename: '/private/App.app/main.jsbundle', function: 'submit', lineno: 1, colno: 120000 },
    { filename: 'Expo/NativeResponse.swift', platform: 'cocoa', lineno: 63 },
  ] } }] } };
}

test.each([['ios', 'staging'], ['android', 'staging'], ['ios', 'production'], ['android', 'production']] as const)
('preserves Hermes runtime identity on %s/%s without replacing app mapping', async (platform, environment) => {
  process.env.EXPO_PUBLIC_APP_ENV = environment;
  const sdk = sdkRewrite(platform);
  const original = await sdk.processEvent!(event(), {}, {} as Client);
  const bundle = platform === 'ios' ? 'app:///main.jsbundle' : 'app:///index.android.bundle';
  expect(original?.exception?.values?.[0].stacktrace?.frames?.[0].filename).toBe(bundle);
  const [fixed] = preserveHermesRuntimeFrames([sdk]);
  const result = await fixed.processEvent!(event(), {}, {} as Client);
  const frames = result?.exception?.values?.[0].stacktrace?.frames;
  expect(frames?.[0]).toMatchObject({ filename: 'InternalBytecode.js', abs_path: 'InternalBytecode.js',
    function: 'tryCallOne', in_app: false });
  expect(result?.extra).toEqual({ hermes_runtime_frames: [{ exception: 0, frame: 0, line: 1, offset: 1296 }] });
  expect(frames?.[0]).not.toHaveProperty('lineno');
  expect(frames?.[0]).not.toHaveProperty('colno');
  expect(frames).toHaveLength(3);
  expect(frames?.[1]).toEqual(original?.exception?.values?.[0].stacktrace?.frames?.[1]);
  expect(frames?.[2]).toEqual(original?.exception?.values?.[0].stacktrace?.frames?.[2]);
});

test.each(['development', undefined])('leaves the prior representation unchanged outside release environments (%s)', async environment => {
  if (environment === undefined) delete process.env.EXPO_PUBLIC_APP_ENV;
  else process.env.EXPO_PUBLIC_APP_ENV = environment;
  const [integration] = preserveHermesRuntimeFrames([sdkRewrite('ios')]);
  const result = await integration.processEvent!(event(), {}, {} as Client);
  expect(result?.exception?.values?.[0].stacktrace?.frames?.[0]).toEqual({
    filename: 'app:///InternalBytecode.js', function: 'tryCallOne', lineno: 1, colno: 1297, in_app: false,
  });
});

test('retains each runtime frame, its metadata and the application Debug ID across exceptions', async () => {
  const input: Event = { debug_meta: { images: [{ type: 'sourcemap', code_file: 'app:///main.jsbundle', debug_id: 'synthetic' }] },
    exception: { values: [
      { stacktrace: { frames: [Object.assign({ filename: 'address at InternalBytecode.js', lineno: 1, colno: 4984, function: 'anonymous' }, { data: { existing: true } })] } },
      { stacktrace: { frames: [{ filename: '/engine/InternalBytecode.js', lineno: 1, colno: 0, function: 'tryCallOne' }] } },
    ] } };
  const [integration] = preserveHermesRuntimeFrames([sdkRewrite('ios')]);
  const result = await integration.processEvent!(input, {}, {} as Client);
  expect(result?.debug_meta).toEqual(input.debug_meta);
  expect(result?.exception?.values?.[0].stacktrace?.frames?.[0]).toMatchObject({ data: { existing: true } });
  expect(result?.extra).toEqual({ hermes_runtime_frames: [
    { exception: 0, frame: 0, line: 1, offset: 4984 },
    { exception: 1, frame: 0, line: 1, offset: 0 },
  ] });
});

test('does not invent bytecode coordinates or rewrite other source files', async () => {
  const input: Event = { exception: { values: [{ stacktrace: { frames: [
    { filename: 'InternalBytecode.js', function: 'anonymous' },
    { filename: 'CustomInternalBytecode.js', lineno: 20, colno: 4 },
    { filename: 'InternalBytecode.js', platform: 'java', lineno: 20 },
  ] } }] } };
  const expected = await sdkRewrite('ios').processEvent!(structuredClone(input), {}, {} as Client);
  const [integration] = preserveHermesRuntimeFrames([sdkRewrite('ios')]);
  const result = await integration.processEvent!(input, {}, {} as Client);
  expect(result?.extra).toEqual({ hermes_runtime_frames: [{ exception: 0, frame: 0 }] });
  expect(result?.exception?.values?.[0].stacktrace?.frames?.slice(1)).toEqual(expected?.exception?.values?.[0].stacktrace?.frames?.slice(1));
});

test.each(['staging', 'production'])('only bounded numeric runtime locations survive in %s, never member data', environment => {
  process.env.EXPO_PUBLIC_APP_ENV = environment;
  expect(hermesRuntimeFrameExtra({ extra: { secret: 'private', hermes_runtime_frames: [
    { exception: 0, frame: 2, line: 1, offset: 1296, member: 'private' },
    { exception: 1, frame: 3, line: -1, offset: 'private' }, null, { exception: -1, frame: 0 },
  ] } })).toEqual({ hermes_runtime_frames: [{ exception: 0, frame: 2, line: 1, offset: 1296 }, { exception: 1, frame: 3 }] });
  expect(hermesRuntimeFrameExtra({ extra: { hermes_runtime_frames: 'private' } })).toBeUndefined();
  expect(hermesRuntimeFrameExtra({ extra: { hermes_runtime_frames: [null] } })).toBeUndefined();
  expect((hermesRuntimeFrameExtra({ extra: { hermes_runtime_frames: Array(1001).fill({ exception: 0, frame: 0 }) } })?.hermes_runtime_frames as unknown[]).length).toBe(1000);
  delete process.env.EXPO_PUBLIC_APP_ENV;
  expect(hermesRuntimeFrameExtra({ extra: { hermes_runtime_frames: [{ exception: 0, frame: 0 }] } })).toBeUndefined();
});

test('leaves unrelated integrations and empty events alone', async () => {
  const untouched = { name: 'Other' };
  const [first, second] = preserveHermesRuntimeFrames([untouched, sdkRewrite('ios')]);
  expect(first).toBe(untouched);
  expect(await second.processEvent!({}, {}, {} as Client)).toEqual({});
});
