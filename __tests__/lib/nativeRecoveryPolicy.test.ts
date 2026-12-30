const { recoveryEnvironment, bindRecoveryHosts }:
  import('../../plugins/nativeRecoveryPolicy.cts').NativeRecoveryPolicy = require('../../plugins/nativeRecoveryPolicy.cts');
const staging = ['ohrcupagdoilkwhecict.supabase.co', 'doji-orchestrator-staging.faheygs.workers.dev'] as const;
const production = ['tvixsmqxotuvyjqzmjla.supabase.co', 'doji-orchestrator.faheygs.workers.dev'] as const;

test('recovery binds exactly one matching environment', () => {
  expect(recoveryEnvironment(...staging)).toBe('staging');
  expect(recoveryEnvironment(...production)).toBe('production');
  for (const [db, gateway] of [[staging[0], production[1]], [production[0], staging[1]],
    ['untrusted.invalid', staging[1]], [production[0], production[1] + '.invalid']]) {
    expect(() => recoveryEnvironment(db, gateway)).toThrow('same-environment');
  }
});

test('binding replaces only the two endpoint literals, never algorithm or arbitrary input', () => {
  const template = `before "${staging[0]}" middle "${staging[1]}" after`;
  expect(bindRecoveryHosts(template, 'staging')).toBe(template);
  expect(bindRecoveryHosts(template, 'production'))
    .toBe(`before "${production[0]}" middle "${production[1]}" after`);
  for (const source of ['', template + staging[0], staging[0]])
    expect(() => bindRecoveryHosts(source, 'production')).toThrow('template changed');
});
