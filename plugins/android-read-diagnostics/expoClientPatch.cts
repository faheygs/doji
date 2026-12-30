const { readFileSync, writeFileSync }:typeof import('node:fs') = require('node:fs');
const { dirname, join }:typeof import('node:path') = require('node:path');
const { createHash }:typeof import('node:crypto') = require('node:crypto');
const { originalFetchModule, repairFetchModule, repairNativeResponse, repairResponseSink }:
  import('./fetchBodyRepair.cts').FetchBodyRepair = require('./fetchBodyRepair.cts');
const { restorePoolRecovery, applyPoolRecovery }:
  import('./stagingPoolRecovery.cts').StagingPoolRecovery = require('./stagingPoolRecovery.cts');
const { recoveryEnvironment, bindRecoveryHosts }:
  import('../nativeRecoveryPolicy.cts').NativeRecoveryPolicy = require('../nativeRecoveryPolicy.cts');

// Expo has no per-fetch client customization API in this pinned SDK. Keep this
// patch Android-only and fail closed on SDK changes; do not replace the global
// OkHttp factory (that would also alter Fresco/WebSocket client defaults).
// The accepted SDK must retain the reviewed normalized ExpoFetchModule.kt hash.
const VERSION = '57.0.34';
const SOURCE_HASH = '3c766cf8a30f00a91f3a6116aa9e7f6a44f26d7fe2179cd7c114cbbfb56b08ea';

function instrumentExpoClient(source:string, version:string, host:string, gatewayHost:string, generationRecovery = false):string {
  if (version !== VERSION) throw new Error('Expo fetch diagnostics require SDK source compatibility review');
  recoveryEnvironment(host, gatewayHost);
  const line = `      .addInterceptor(DojiReadResponseHints("${host}", "${gatewayHost}")) // Doji passive read observer\n`;
  const anchor = 'OkHttpClientProvider.createClient(reactContext)\n      .newBuilder()\n';
  const recovery = `DojiReadConnectionRecovery.builder(OkHttpClientProvider.createClient(reactContext), "${host}", "${gatewayHost}")\n`;
  const normalized = restorePoolRecovery(originalFetchModule(source), host, gatewayHost).replace(recovery, anchor);
  const original = normalized.replace(line, '');
  const hash = createHash('sha256').update(original).digest('hex');
  if (hash !== SOURCE_HASH) throw new Error('Expo fetch source changed: review diagnostics before building');
  if (original.split(anchor).length !== 2) throw new Error('Expected one Expo fetch client builder');
  const patched = repairFetchModule(original.replace(anchor, recovery + line));
  return generationRecovery ? applyPoolRecovery(patched, host, gatewayHost) : patched;
}

function patchExpoClient(projectRoot:string, host:string, gatewayHost:string, generationRecovery = false):void {
  const environment = recoveryEnvironment(host, gatewayHost);
  const packagePath = require.resolve('expo/package.json', { paths: [projectRoot] });
  const { version } = JSON.parse(readFileSync(packagePath, 'utf8'));
  const directory = join(dirname(packagePath), 'android/src/main/java/expo/modules/fetch');
  const sourcePath = join(directory, 'ExpoFetchModule.kt');
  const source = readFileSync(sourcePath, 'utf8');
  // Validate before any writes. Helper is generated from the exact same reviewed
  // Java source compiled by the RN fallback and native controls, in Expo's package.
  const patched = instrumentExpoClient(source, version, host, gatewayHost, generationRecovery);
  const responsePath = join(directory, 'NativeResponse.kt');
  const responseSource = readFileSync(responsePath, 'utf8');
  const responsePatched = repairNativeResponse(responseSource, version);
  const sinkPath = join(directory, 'ResponseSink.kt');
  const sinkSource = readFileSync(sinkPath, 'utf8');
  const sinkPatched = repairResponseSink(sinkSource, version);
  const helper = readFileSync(join(__dirname, 'DojiReadResponseHints.java'), 'utf8');
  if (!helper.startsWith('package com.doji.network;')) throw new Error('Unexpected diagnostic helper package');
  const recovery = readFileSync(join(__dirname, 'DojiReadConnectionRecovery.java'), 'utf8');
  if (!recovery.startsWith('package expo.modules.fetch;')) throw new Error('Unexpected recovery helper package');
  const poolHelpers = generationRecovery ? ['DojiPoolGenerationRecovery.java', 'ForwardingRecoveryListener.java'].map(name => {
    const contents = readFileSync(join(__dirname, name), 'utf8');
    if (!contents.startsWith('package expo.modules.fetch;')) throw Error('Unexpected pool helper package');
    return { name, contents: name === 'DojiPoolGenerationRecovery.java'
      ? bindRecoveryHosts(contents, environment) : contents };
  }) : [];
  writeFileSync(join(directory, 'DojiReadResponseHints.java'), helper.replace('package com.doji.network;', 'package expo.modules.fetch;'));
  writeFileSync(join(directory, 'DojiReadConnectionRecovery.java'), recovery);
  for (const { name, contents } of poolHelpers) writeFileSync(join(directory, name), contents);
  if (source !== patched) writeFileSync(sourcePath, patched);
  if (responseSource !== responsePatched) writeFileSync(responsePath, responsePatched);
  if (sinkSource !== sinkPatched) writeFileSync(sinkPath, sinkPatched);
}

module.exports = { instrumentExpoClient, patchExpoClient };
export type ExpoClientPatch = {instrumentExpoClient:typeof instrumentExpoClient;patchExpoClient:typeof patchExpoClient};
