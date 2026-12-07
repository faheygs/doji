import type { MobileEnvironmentPolicy } from '../mobileEnvironment.cts';
const {
  variantFor,
  validateStagingEnvironment,
}: MobileEnvironmentPolicy = require('../mobileEnvironment.cts');

type Environment = Readonly<Record<string, string | undefined>>;
type Comparison = { variant: 'baseline' | 'candidate'; collection: 'off' | 'local'; until: number };

function comparisonFor(env: Environment, now = Date.now()): Comparison | undefined {
  const variant = env.DOJI_IOS_CAMERA_COMPARISON;
  const collection = env.DOJI_IOS_CAMERA_MARKERS ?? 'off';
  const until = env.DOJI_IOS_CAMERA_MARKERS_UNTIL;
  const profile = env.EAS_BUILD_PROFILE;
  if (
    (profile === 'staging-camera-baseline' && variant !== 'baseline') ||
    (profile === 'staging-camera-candidate' && variant !== 'candidate')
  )
    throw Error('Camera comparison must match its explicit build profile');
  if (!variant) {
    if (collection !== 'off' || until) throw Error('Camera markers require an explicit comparison');
    return undefined;
  }
  if (variant !== 'baseline' && variant !== 'candidate') throw Error('Unknown camera comparison');
  if (variantFor(env) !== 'staging' || env.EAS_BUILD_PLATFORM !== 'ios')
    throw Error('Camera comparison requires the Staging iOS identity');
  validateStagingEnvironment(env, true);
  if (
    env.EXPO_PUBLIC_RELEASE_CHANNEL !== 'staging' ||
    env.SENTRY_DISABLE_AUTO_UPLOAD !== 'true' ||
    env.EXPO_PUBLIC_STAGING_PUSH_ENABLED !== 'false' ||
    env.EXPO_PUBLIC_WORKFLOW_REPORTING_ENABLED !== 'false'
  )
    throw Error('Camera comparison requires Staging channel with uploads/push/reporting disabled');
  if (collection !== 'off' && collection !== 'local') throw Error('Unknown camera collection mode');
  if (collection === 'off') {
    if (until) throw Error('Disabled camera markers cannot have an expiry');
    return { variant, collection, until: 0 };
  }
  const deadline = Date.parse(until ?? '');
  if (!Number.isFinite(deadline) || deadline <= now || deadline > now + 4 * 60 * 60 * 1000)
    throw Error('Local camera markers require an expiry within four hours');
  return { variant, collection, until: deadline / 1000 };
}

module.exports = { comparisonFor };
export type CameraComparison = Comparison;
export type CameraComparisonPolicy = { comparisonFor: typeof comparisonFor };
