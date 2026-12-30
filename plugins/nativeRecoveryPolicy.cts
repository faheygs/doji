const { destinations, variantFor, validateStagingEnvironment }:
  import('./mobileEnvironment.cts').MobileEnvironmentPolicy = require('./mobileEnvironment.cts');
type RecoveryEnvironment = 'staging' | 'production';

function recoveryEnvironment(host: string, gateway: string): RecoveryEnvironment {
  for (const environment of ['staging', 'production'] as const) {
    const target = destinations[environment];
    if (host === new URL(target.database).hostname && gateway === new URL(target.worker).hostname)
      return environment;
  }
  throw Error('Recovery requires an exact same-environment destination pair');
}

function validateRecoveryEnvironment(env: Readonly<Record<string, string | undefined>>): RecoveryEnvironment {
  if (variantFor(env) !== 'production') {
    validateStagingEnvironment(env, true);
    return 'staging';
  }
  // The ordinary preinstall guard still owns signing/upload configuration.
  // Recheck transport bindings here before changing any native dependency source.
  const exact: Record<string, string> = {
    EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_APP_ENV: 'production',
    EXPO_PUBLIC_RELEASE_CHANNEL: 'production',
    EXPO_PUBLIC_SUPABASE_URL: destinations.production.database,
    EXPO_PUBLIC_COMMAND_GATEWAY_URL: destinations.production.worker,
    EXPO_PUBLIC_SCALE_READ_URL: destinations.production.worker,
  };
  for (const [key, value] of Object.entries(exact))
    if (env[key] !== value) throw Error(`Invalid native recovery binding: ${key}`);
  return 'production';
}

/** Bind the qualified Staging template to one environment, not a combined allowlist. */
function bindRecoveryHosts(source: string, environment: RecoveryEnvironment): string {
  if (environment === 'staging') return source;
  for (const key of ['database', 'worker'] as const) {
    const before = new URL(destinations.staging[key]).hostname;
    const after = new URL(destinations.production[key]).hostname;
    if (source.split(before).length !== 2) throw Error('Recovery host template changed');
    source = source.replace(before, after);
  }
  return source;
}

module.exports = { recoveryEnvironment, validateRecoveryEnvironment, bindRecoveryHosts };
export type NativeRecoveryPolicy = {
  recoveryEnvironment: typeof recoveryEnvironment;
  validateRecoveryEnvironment: typeof validateRecoveryEnvironment;
  bindRecoveryHosts: typeof bindRecoveryHosts;
};
