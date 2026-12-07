import type { ConfigPlugin } from '@expo/config-plugins';
import type { CameraComparison } from './ios-camera-comparison/policy.cts';
import type { PickerPatch } from './ios-camera-comparison/pickerPatch.cts';
const {
  withDangerousMod,
  withInfoPlist,
}: typeof import('@expo/config-plugins') = require('@expo/config-plugins');
const { patchPicker }: PickerPatch = require('./ios-camera-comparison/pickerPatch.cts');

const withIOSCameraComparison: ConfigPlugin<CameraComparison> = (config, options) => {
  if (
    config.ios?.bundleIdentifier !== 'com.doit.challengeapp.staging' ||
    !['baseline', 'candidate'].includes(options.variant) ||
    !['off', 'local'].includes(options.collection) ||
    (options.collection === 'off'
      ? options.until !== 0
      : !Number.isFinite(options.until) ||
        options.until <= Date.now() / 1000 ||
        options.until > Date.now() / 1000 + 4 * 60 * 60)
  )
    throw Error('Invalid Staging camera plugin configuration');
  config = withInfoPlist(config, (mod) => {
    mod.modResults.DojiCameraEnvironment = 'staging';
    mod.modResults.DojiCameraComparison = options.variant;
    mod.modResults.DojiCameraMarkers = options.collection === 'local';
    mod.modResults.DojiCameraMarkersUntil = options.until;
    return mod;
  });
  return withDangerousMod(config, [
    'ios',
    async (mod) => {
      patchPicker(mod.modRequest.projectRoot);
      return mod;
    },
  ]);
};
module.exports = withIOSCameraComparison;
