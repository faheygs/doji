const assert: typeof import('node:assert/strict') = require('node:assert/strict');
const { createHash }: typeof import('node:crypto') = require('node:crypto');
const { validateRecoveryEnvironment, bindRecoveryHosts }:
  import('../nativeRecoveryPolicy.cts').NativeRecoveryPolicy = require('../nativeRecoveryPolicy.cts');
const paths = {
  module: 'node_modules/expo/ios/Fetch/ExpoFetchModule.swift',
  task: 'node_modules/expo/ios/Fetch/ExpoURLSessionTask.swift',
  helper: 'node_modules/expo/ios/Fetch/DojiSessionRecovery.swift',
  source: 'plugins/ios-session-recovery/DojiSessionRecovery.swift',
};
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const moduleEdits = [
  ['  private lazy var urlSession = createURLSession()', '  private lazy var urlSession = createURLSession()\n  private let dojiRecovery = DojiSessionRecovery(queue: fetchRequestQueue)'],
  ['      urlSession.invalidateAndCancel()', '      let recovery = dojiRecovery\n      fetchRequestQueue.async { recovery.invalidateAll() }\n      urlSession.invalidateAndCancel()'],
  ['        request.start(', '        request.task.dojiRecovery = dojiRecovery\n        request.start('],
] as const;
const taskEdits = [
  ['  private var task: URLSessionDataTask?', '  private var task: URLSessionDataTask?\n  internal weak var dojiRecovery: DojiSessionRecovery?\n  private var dojiCancelRecovery: (() -> Void)?'],
  ['    let task = urlSession.dataTask(with: request as URLRequest)', `    let selectedSession = dojiRecovery?.session(for: url, fallback: urlSession) ?? urlSession
    let task = selectedSession.dataTask(with: request as URLRequest)
    dojiCancelRecovery = { [weak recovery = dojiRecovery, weak task, weak selectedSession] in
      guard let task, let session = selectedSession else { return }
      recovery?.cancelBeforeHeaders(task: task, session: session)
    }`],
  ['      urlSessionDelegate.removeDelegate(task: task)', '      dojiCancelRecovery?()\n      dojiCancelRecovery = nil\n      urlSessionDelegate.removeDelegate(task: task)'],
] as const;

function transform(source: string, edits: readonly (readonly [string, string])[], originalHash: string): string {
  let original = source;
  if (source.includes('dojiRecovery')) {
    for (const [before, after] of edits) {
      assert.equal(original.split(after).length, 2, 'Partial or changed iOS recovery source');
      original = original.replace(after, before);
    }
  }
  assert.equal(hash(original), originalHash, 'Pinned Expo iOS source changed');
  let result = original;
  for (const [before, after] of edits) {
    assert.equal(result.split(before).length, 2, 'Changed iOS recovery anchor');
    result = result.replace(before, after);
  }
  return result;
}

/** Pure source transform; no compilation, capture, trust override or request replay. */
function prepareRecovery(module: string, task: string) {
  return {
    [paths.module]: transform(module, moduleEdits, '313c5ee727bad075b7f53c8ce6b0900e75a8cae185c45ad9dcdfcec32a061267'),
    [paths.task]: transform(task, taskEdits, '9db541ccf42a74466d110f76189aed52b534f3b51b91688366e62a05df520b7c'),
  };
}

/** npm postinstall precedes Expo prebuild and CocoaPods; EAS post-install is too late. */
function installRecovery(read: (path: string) => string, write: (path: string, value: string) => void,
  env: Readonly<Record<string, string | undefined>>, platform: string): boolean {
  if (env.EAS_BUILD !== 'true' || env.EAS_BUILD_PLATFORM !== 'ios') return false;
  if (['staging-camera-baseline', 'staging-camera-candidate'].includes(env.EAS_BUILD_PROFILE ?? '')) return false;
  assert.equal(platform, 'darwin', 'iOS recovery requires the macOS builder');
  assert.ok(['preview', 'development', 'staging', 'production'].includes(env.EAS_BUILD_PROFILE ?? ''), 'Unsupported iOS recovery profile');
  const environment = validateRecoveryEnvironment(env);
  assert.equal(JSON.parse(read('node_modules/expo/package.json')).version, '57.0.34');
  assert.equal(JSON.parse(read('node_modules/expo-modules-core/package.json')).version, '57.0.26');
  const template = read(paths.source);
  assert.equal(hash(template.replace(/\r\n/g, '\n')), '604bcf7e19dcaef781097a8f7a62365334c659061783db244a33669ba802b2b3', 'Recovery helper changed');
  const helper = environment === 'staging' ? template : bindRecoveryHosts(template, environment)
    .replace('["com.doit.challengeapp.development", "com.doit.challengeapp.staging"]', '["com.doit.challengeapp"]')
    .replace('Staging-only connection recovery.', 'Production-bound connection recovery.');
  const module = read(paths.module), task = read(paths.task), installed = read(paths.helper);
  const output = { ...prepareRecovery(module, task), [paths.helper]: helper };
  const completed = module === output[paths.module] && task === output[paths.task] && installed === helper;
  if (!completed) assert.ok(!module.includes('dojiRecovery') && !task.includes('dojiRecovery') && installed === '', 'Partial iOS recovery install');
  const packageText = read('package.json');
  const pkg = JSON.parse(packageText);
  pkg.expo ??= {}; pkg.expo.autolinking ??= {}; pkg.expo.autolinking.ios ??= {};
  const existing = pkg.expo.autolinking.ios.buildFromSource ?? [];
  assert.ok(Array.isArray(existing) && existing.every((value: unknown) => typeof value === 'string'), 'Invalid autolinking source policy');
  // The camera dependency closure is required alongside source-built Expo/Core.
  // This edits only the isolated builder copy, never normal repository config.
  pkg.expo.autolinking.ios.buildFromSource = [...new Set([...existing, 'expo', 'expo-modules-core', 'expo-camera'])];
  const nextPackage = JSON.stringify(pkg, null, 2) + '\n';
  // Validate every input before the first write; a failed build must not reuse a partial checkout.
  if (!completed) for (const [path, value] of Object.entries(output)) write(path, value);
  if (packageText !== nextPackage) write('package.json', nextPackage);
  return true;
}

module.exports = { paths, prepareRecovery, installRecovery };
export type IOSSessionRecovery = { paths: typeof paths; prepareRecovery: typeof prepareRecovery; installRecovery: typeof installRecovery };
