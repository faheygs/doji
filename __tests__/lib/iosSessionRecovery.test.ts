import { readFileSync } from 'node:fs';
const { paths, prepareRecovery, installRecovery }: import('../../plugins/ios-session-recovery/patch.cts').IOSSessionRecovery = require('../../plugins/ios-session-recovery/patch.cts');
const read = (path: string) => readFileSync(path, 'utf8');
const originalModule = read(paths.module), originalTask = read(paths.task), helper = read(paths.source);
const env = {
  EAS_BUILD: 'true', EAS_BUILD_PLATFORM: 'ios', EAS_BUILD_PROFILE: 'preview', DOJI_APP_VARIANT: 'staging',
  DOJI_STAGING_BUILD_NUMBER: '66', EXPO_PUBLIC_APP_ENV: 'staging',
  EXPO_PUBLIC_SUPABASE_URL: 'https://ohrcupagdoilkwhecict.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: `fixture.${Buffer.from(JSON.stringify({ role: 'anon', ref: 'ohrcupagdoilkwhecict' })).toString('base64url')}.fixture`,
  EXPO_PUBLIC_COMMAND_GATEWAY_URL: 'https://doji-orchestrator-staging.faheygs.workers.dev',
  EXPO_PUBLIC_SCALE_READ_URL: 'https://doji-orchestrator-staging.faheygs.workers.dev',
  EXPO_PUBLIC_MEDIA_TRANSFORMS_ENABLED: 'false',
  EXPO_PUBLIC_SENTRY_DSN: `https://${'a'.repeat(32)}@o1.ingest.sentry.io/4512328707342336`,
};
function fixture() {
  const data = new Map<string, string>([[paths.module, originalModule], [paths.task, originalTask], [paths.source, helper],
    ['node_modules/expo/package.json', '{"version":"57.0.34"}'],
    ['node_modules/expo-modules-core/package.json', '{"version":"57.0.26"}'], ['package.json', read('package.json')]]);
  const write = jest.fn((path: string, value: string) => { data.set(path, value); });
  return { data, write, read: (path: string) => data.get(path) ?? '' };
}

test('pinned generation transform preserves provider configuration and explicit task cancellation', () => {
  const output = prepareRecovery(originalModule, originalTask);
  expect(prepareRecovery(output[paths.module]!, output[paths.task]!)).toEqual(output);
  expect(output[paths.task]).toMatch(/dojiCancelRecovery\?\(\)[\s\S]*removeDelegate[\s\S]*task.cancel\(\)/);
  expect(output[paths.task]!.match(/dataTask\(with:/g)).toHaveLength(1);
  expect(helper).toContain('session.finishTasksAndInvalidate()');
  expect(helper).toContain('current.first(where: { $0.value === session })');
  expect(helper).toContain('configuration: fallback.configuration');
  expect(helper).toContain('delegate: fallback.delegate, delegateQueue: fallback.delegateQueue');
  expect(helper).toContain('task.state == .running, task.response == nil');
  expect(helper).not.toMatch(/Timing|synthetic|192\.168|SecTrust|#if DEBUG|com.doit.challengeapp"/);
});

test.each(['preview', 'development', 'staging'])('builder %s installs without a diagnostic harness and repeats safely', profile => {
  const f = fixture();
  const config = { ...env, EAS_BUILD_PROFILE: profile, DOJI_APP_VARIANT: profile === 'development' ? 'development' : 'staging' };
  expect(installRecovery(f.read, f.write, config, 'darwin')).toBe(true);
  expect(f.write).toHaveBeenCalledTimes(4);
  const pkg = JSON.parse(f.read('package.json'));
  expect(pkg.expo.autolinking.ios.buildFromSource).toEqual(['expo', 'expo-modules-core', 'expo-camera']);
  expect(pkg.dependencies).toEqual(JSON.parse(read('package.json')).dependencies);
  installRecovery(f.read, f.write, config, 'darwin');
  expect(f.write).toHaveBeenCalledTimes(4);
});

test.each([{ ...env, EAS_BUILD_PLATFORM: 'android' }, {},
  { ...env, EAS_BUILD_PROFILE: 'staging-camera-baseline' }, { ...env, EAS_BUILD_PROFILE: 'staging-camera-candidate' },
  { ...env, EAS_BUILD: 'false' }])('Android and ordinary installs do not even read inputs', config => {
  const read = jest.fn(() => { throw Error('Should not read'); }), write = jest.fn();
  expect(installRecovery(read, write, config, 'win32')).toBe(false);
  expect(read).not.toHaveBeenCalled(); expect(write).not.toHaveBeenCalled();
});

const production = {
  ...env, EAS_BUILD_PROFILE: 'production', DOJI_APP_VARIANT: 'production',
  EXPO_PUBLIC_APP_ENV: 'production', EXPO_PUBLIC_RELEASE_CHANNEL: 'production',
  EXPO_PUBLIC_SUPABASE_URL: 'https://tvixsmqxotuvyjqzmjla.supabase.co',
  EXPO_PUBLIC_COMMAND_GATEWAY_URL: 'https://doji-orchestrator.faheygs.workers.dev',
  EXPO_PUBLIC_SCALE_READ_URL: 'https://doji-orchestrator.faheygs.workers.dev',
};

test('production preparation changes only identity and destination literals in the qualified helper', () => {
  const f = fixture();
  expect(installRecovery(f.read, f.write, production, 'darwin')).toBe(true);
  const generated = f.read(paths.helper);
  expect(generated).toContain('["com.doit.challengeapp"]');
  expect(generated).not.toMatch(/ohrcupagdoilkwhecict|orchestrator-staging|challengeapp.staging|challengeapp.development/);
  expect(generated.replace('["com.doit.challengeapp"]', '["com.doit.challengeapp.development", "com.doit.challengeapp.staging"]')
    .replace('tvixsmqxotuvyjqzmjla.supabase.co', 'ohrcupagdoilkwhecict.supabase.co')
    .replace('doji-orchestrator.faheygs.workers.dev', 'doji-orchestrator-staging.faheygs.workers.dev')
    .replace('Production-bound connection recovery.', 'Staging-only connection recovery.')).toBe(helper);
  installRecovery(f.read, f.write, production, 'darwin');
  expect(f.write).toHaveBeenCalledTimes(4);
  expect(JSON.parse(f.read('package.json')).expo.autolinking.ios.buildFromSource)
    .toEqual(['expo', 'expo-modules-core', 'expo-camera']);
});

test.each(['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_COMMAND_GATEWAY_URL', 'EXPO_PUBLIC_SCALE_READ_URL',
  'EXPO_PUBLIC_APP_ENV', 'EXPO_PUBLIC_RELEASE_CHANNEL', 'DOJI_APP_VARIANT', 'EAS_BUILD_PROFILE'])
('production binding drift in %s fails before reading or writing dependencies', key => {
  const read = jest.fn(() => ''), write = jest.fn();
  expect(() => installRecovery(read, write, { ...production, [key]: 'wrong' }, 'darwin')).toThrow();
  expect(read).not.toHaveBeenCalled(); expect(write).not.toHaveBeenCalled();
});

test('a partially prepared Staging builder cannot be reused for production', () => {
  const f = fixture();
  installRecovery(f.read, f.write, env, 'darwin');
  f.write.mockClear();
  expect(() => installRecovery(f.read, f.write, production, 'darwin')).toThrow('Partial');
  expect(f.write).not.toHaveBeenCalled();
});

test.each(['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_COMMAND_GATEWAY_URL', 'EXPO_PUBLIC_SCALE_READ_URL',
  'EXPO_PUBLIC_APP_ENV', 'DOJI_APP_VARIANT', 'EAS_BUILD_PROFILE'])('rejects mixed environment %s before writes', key => {
  const f = fixture();
  expect(() => installRecovery(f.read, f.write, { ...env, [key]: 'wrong' }, 'darwin')).toThrow();
  expect(f.write).not.toHaveBeenCalled();
});

test.each([paths.module, paths.task, paths.source, 'node_modules/expo/package.json',
  'node_modules/expo-modules-core/package.json', 'package.json'])('input drift at %s fails before writes', path => {
  const f = fixture(); f.data.set(path, 'changed');
  expect(() => installRecovery(f.read, f.write, env, 'darwin')).toThrow();
  expect(f.write).not.toHaveBeenCalled();
});

test('partial install and non-macOS builder fail closed', () => {
  const f = fixture(); f.data.set(paths.module, prepareRecovery(originalModule, originalTask)[paths.module]!);
  expect(() => installRecovery(f.read, f.write, env, 'darwin')).toThrow('Partial');
  expect(() => installRecovery(f.read, f.write, env, 'win32')).toThrow('macOS');
  expect(f.write).not.toHaveBeenCalled();
});

test('EAS archive retains only runtime recovery inputs, not experimental tools', () => {
  const ignore = read('.easignore');
  for (const path of [paths.source, 'plugins/ios-session-recovery/patch.cts', 'scripts/install-ios-staging-recovery.cts',
    'plugins/nativeRecoveryPolicy.cts',
    'plugins/android-read-diagnostics/DojiPoolGenerationRecovery.java', 'plugins/android-read-diagnostics/ForwardingRecoveryListener.java'])
    expect(ignore).toContain(`!/${path}`);
  expect(ignore).not.toContain('!/scripts/native-timing');
  // EAS runs its post-install hook AFTER pod install, too late for source selection.
  const scripts = JSON.parse(read('package.json')).scripts;
  expect(scripts.postinstall).toBe('node scripts/install-ios-staging-recovery.cts');
  expect(scripts['eas-build-post-install']).toBeUndefined();
});
