import { readFileSync } from 'node:fs';
const { instrumentExpoClient } = require('../../plugins/android-read-diagnostics/expoClientPatch.cts');
const { originalFetchModule, repairNativeResponse, repairResponseSink } = require('../../plugins/android-read-diagnostics/fetchBodyRepair.cts');
const source = readFileSync('node_modules/expo/android/src/main/java/expo/modules/fetch/ExpoFetchModule.kt', 'utf8');
const version = require('expo/package.json').version;
const stagingHost = 'ohrcupagdoilkwhecict.supabase.co';
const stagingGateway = 'doji-orchestrator-staging.faheygs.workers.dev';
const stagingLine = `      .addInterceptor(DojiReadResponseHints("${stagingHost}", "${stagingGateway}")) // Doji passive read observer\n`;
// A local staging prebuild already attaches this exact reviewed observer. Keep
// that installed dependency untouched; the patcher still validates its source hash.
const staging = source.replace(/\r\n/g, '\n').includes(stagingLine);
const host = staging ? stagingHost : 'tvixsmqxotuvyjqzmjla.supabase.co';
const gateway = staging ? stagingGateway : 'doji-orchestrator.faheygs.workers.dev';
const builder = 'OkHttpClientProvider.createClient(reactContext)\n      .newBuilder()\n';
const recovery = (host: string, gateway: string) => `DojiReadConnectionRecovery.builder(OkHttpClientProvider.createClient(reactContext), "${host}", "${gateway}")\n`;
const pristine = (value: string) => originalFetchModule(value).replace(recovery(host, gateway), builder)
  .replace(`      .addInterceptor(DojiReadResponseHints("${host}", "${gateway}")) // Doji passive read observer\n`, '');

test('patches only the pinned Expo Android fetch builder and is idempotent', () => {
  const result = instrumentExpoClient(source, version, host, gateway);
  const line = `      .addInterceptor(DojiReadResponseHints("${host}", "${gateway}")) // Doji passive read observer\n`;
  expect(result.split(line)).toHaveLength(2);
  expect(result).toContain(`${recovery(host, gateway)}${line}      .addInterceptor(OkHttpFileUrlInterceptor`);
  expect(instrumentExpoClient(result, version, host, gateway)).toBe(result);
  expect(result).not.toContain('setOkHttpClientFactory');
  expect(pristine(result)).toBe(pristine(source));
  expect(result.match(/promise.reject\(response.error/g)).toHaveLength(2);
});

test('preserves native failures and rejects late readers with strict source guards', () => {
  const native = readFileSync('node_modules/expo/android/src/main/java/expo/modules/fetch/NativeResponse.kt', 'utf8');
  const fixed = repairNativeResponse(native, version);
  expect(repairNativeResponse(fixed, version)).toBe(fixed);
  expect(fixed).toContain('throw error?.toCodedException() ?: FetchUnknownException()');
  expect(fixed).toContain('if (this@NativeResponse.state == ResponseState.ERROR_RECEIVED)');
  expect(fixed).toContain('sink.discard()');
  expect(fixed).toContain('withContext(NonCancellable + Dispatchers.IO)');
  expect(() => repairNativeResponse(native, '57.0.35')).toThrow('compatibility');
  expect(() => repairNativeResponse(native + '\n// unrelated edit', version)).toThrow('source changed');
  expect(() => repairNativeResponse(fixed.replace('return@launch', 'return'), version)).toThrow();
});

test('releases partial buffered bytes without allocating another buffer', () => {
  const source = readFileSync('node_modules/expo/android/src/main/java/expo/modules/fetch/ResponseSink.kt', 'utf8');
  const fixed = repairResponseSink(source, version);
  expect(fixed).toContain('fun discard() {\n    bodyQueue.clear()');
  expect(repairResponseSink(fixed, version)).toBe(fixed);
  expect(() => repairResponseSink(source, '58.1.0')).toThrow('compatibility');
  expect(() => repairResponseSink(source + '\n// unknown change', version)).toThrow('source changed');
});

test('fails closed on SDK upgrades, unknown edits and duplicate observers', () => {
  for (const unreviewed of ['57.0.28', '57.0.29', '57.0.30', '57.0.31', '57.0.32', '57.0.33', '57.0.35', '58.0.0'])
    expect(() => instrumentExpoClient(source, unreviewed, host, gateway)).toThrow('compatibility');
  expect(() => instrumentExpoClient(source + '\n// unrelated modification', version, host, gateway)).toThrow('source changed');
  const result = instrumentExpoClient(source, version, host, gateway);
  expect(() => instrumentExpoClient(result.replace(recovery(host, gateway), recovery(host, gateway) + '      .addInterceptor(other)\n'), version, host, gateway)).toThrow();
  const observer = result.split('\n').find((line: string) => line.includes('// Doji passive read observer'));
  expect(() => instrumentExpoClient(result.replace(observer, `${observer}\n${observer}`), version, host, gateway)).toThrow();
  expect(() => instrumentExpoClient(result, version, host, 'different.invalid')).toThrow();
});

test.each([
  [stagingHost, stagingGateway],
  ['tvixsmqxotuvyjqzmjla.supabase.co', 'doji-orchestrator.faheygs.workers.dev'],
])('validates pristine and already-instrumented source for %s', (target, targetGateway) => {
  const patched = instrumentExpoClient(pristine(source), version, target, targetGateway);
  expect(instrumentExpoClient(patched, version, target, targetGateway)).toBe(patched);
  expect(() => instrumentExpoClient(patched, version, 'other.invalid', targetGateway)).toThrow('same-environment');
});

test('generates the Expo helper from the reviewed Java source without a global client factory', () => {
  const fs = require('node:fs');
  const writes = jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
  try {
    jest.isolateModules(() => {
      require('../../plugins/android-read-diagnostics/expoClientPatch.cts').patchExpoClient(process.cwd(), host, gateway);
    });
    const helper = readFileSync('plugins/android-read-diagnostics/DojiReadResponseHints.java', 'utf8');
    expect(writes).toHaveBeenCalledWith(expect.stringMatching(/expo[\\/]modules[\\/]fetch[\\/]DojiReadResponseHints.java$/),
      helper.replace('package com.doji.network;', 'package expo.modules.fetch;'));
    expect(writes).toHaveBeenCalledWith(expect.stringMatching(/expo[\\/]modules[\\/]fetch[\\/]DojiReadConnectionRecovery.java$/),
      readFileSync('plugins/android-read-diagnostics/DojiReadConnectionRecovery.java', 'utf8'));
    expect(helper).not.toContain('setOkHttpClientFactory');
    for (const [path] of writes.mock.calls) expect(path).toMatch(/expo[\\/]android[\\/]src/);
  } finally { writes.mockRestore(); }
});

test('validates every native source before writing any dependency file', () => {
  const fs = require('node:fs');
  const read = fs.readFileSync;
  const writes = jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
  const reads = jest.spyOn(fs, 'readFileSync').mockImplementation((...args: any[]) => {
    const value = read(...args);
    return String(args[0]).endsWith('ResponseSink.kt') ? value + '\n// incompatible' : value;
  });
  try {
    jest.isolateModules(() => {
      expect(() => require('../../plugins/android-read-diagnostics/expoClientPatch.cts')
        .patchExpoClient(process.cwd(), host, gateway)).toThrow('source changed');
    });
    expect(writes).not.toHaveBeenCalled();
  } finally { reads.mockRestore(); writes.mockRestore(); }
});
