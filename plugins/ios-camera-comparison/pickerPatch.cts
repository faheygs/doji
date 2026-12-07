const { createHash }: typeof import('node:crypto') = require('node:crypto');
const { existsSync, readFileSync, writeFileSync }: typeof import('node:fs') = require('node:fs');
const { join }: typeof import('node:path') = require('node:path');
const MODULE_HASH = 'b69f90bb4aee994562e447bfb30349fd699d11da3b0e8950c1f96336e74bb2fd';
const EXTENSION_HASH = 'fc7c0ba15015ea54d95ab75bbc9d099ae8a0f68861000c47aac61380c30e8922';
const marker = '// DOJI_STAGING_CAMERA_COMPARISON_V1';
const modulePath = 'node_modules/expo-image-picker/ios/ImagePickerModule.swift';
const hash = (text: string) => createHash('sha256').update(text).digest('hex');

function assertCleanPicker(root: string): void {
  const file = join(root, modulePath);
  if (existsSync(file) && readFileSync(file, 'utf8').includes(marker))
    throw Error(
      'Comparison-patched picker cannot enter a normal build; use fresh locked dependencies',
    );
}

function replaceOne(source: string, before: string, after: string): string {
  if (source.split(before).length !== 2) throw Error('Unreviewed picker source shape');
  return source.replace(before, after);
}

function instrumentPicker(original: string, probe: string): string {
  if (hash(original) !== MODULE_HASH) throw Error('Unreviewed picker module hash');
  let source = replaceOne(original, 'import UIKit', `${marker}\nimport os\nimport UIKit`);
  source = replaceOne(
    source,
    '  private var currentPickingContext: PickingContext?',
    '  private var dojiCameraProbe: DojiCameraProbe?\n  private var currentPickingContext: PickingContext?',
  );
  source = replaceOne(
    source,
    '    let picker = UIImagePickerController()\n    picker.fixCannotMoveEditingBox()',
    `    let probe = DojiCameraProbe.start(source: sourceType, editing: options.allowsEditing)
    self.dojiCameraProbe = probe
    let picker = dojiCameraMeasure(probe, "Create picker") { UIImagePickerController() }
    if !DojiCameraProbe.skipsWorkaround(source: sourceType, editing: options.allowsEditing) {
      dojiCameraMeasure(probe, "Crop workaround") { picker.fixCannotMoveEditingBox() }
    } else {
      probe?.event("Crop workaround skipped")
    }`,
  );
  source = replaceOne(
    source,
    '    presentPickerUI(picker, pickingContext: pickingContext)\n  }\n\n  private func checkMicrophonePermissions',
    '    probe?.event("Picker configured")\n    presentPickerUI(picker, pickingContext: pickingContext)\n  }\n\n  private func checkMicrophonePermissions',
  );
  source = replaceOne(
    source,
    '    currentViewController.present(picker, animated: true, completion: nil)',
    '    dojiCameraMeasure(self.dojiCameraProbe, "Present picker") {\n      currentViewController.present(picker, animated: true, completion: nil)\n    }',
  );
  for (const [entry, name] of [
    ['  func didCancelPicking() {', 'Picker canceled'],
    ['  func didPickMedia(mediaInfo: MediaInfo) {', 'Picker returned media'],
  ]) {
    source = replaceOne(
      source,
      entry!,
      `${entry}\n    self.dojiCameraProbe?.event("${name}")\n    self.dojiCameraProbe = nil`,
    );
  }
  // PHPicker is outside this experiment; it must not inherit a canceled legacy probe.
  source = replaceOne(
    source,
    '  private func launchMultiSelectPicker(pickingContext: PickingContext) {',
    '  private func launchMultiSelectPicker(pickingContext: PickingContext) {\n    self.dojiCameraProbe = nil',
  );
  return `${source}\n${probe}`;
}

function patchPicker(root: string): void {
  const file = join(root, modulePath);
  const packagePath = join(root, 'node_modules/expo-image-picker');
  const version = JSON.parse(readFileSync(join(packagePath, 'package.json'), 'utf8')).version;
  if (version !== '57.0.22') throw Error('Camera comparison requires locked picker 57.0.22');
  if (
    hash(readFileSync(join(packagePath, 'ios/UIImagePickerControllerExtentsion.swift'), 'utf8')) !==
    EXTENSION_HASH
  )
    throw Error('Unreviewed picker workaround hash');
  const originalFile = `${file}.doji-comparison-original`;
  const current = readFileSync(file, 'utf8');
  const original = existsSync(originalFile) ? readFileSync(originalFile, 'utf8') : current;
  const patched = instrumentPicker(
    original,
    readFileSync(join(__dirname, 'DojiCameraProbe.swift'), 'utf8'),
  );
  if (current !== original && current !== patched)
    throw Error('Unknown picker edits; refusing overwrite');
  if (!existsSync(originalFile)) writeFileSync(originalFile, original, { flag: 'wx' });
  if (current !== patched) writeFileSync(file, patched);
}

module.exports = { assertCleanPicker, instrumentPicker, patchPicker, MODULE_HASH, EXTENSION_HASH };
export type PickerPatch = {
  assertCleanPicker: typeof assertCleanPicker;
  instrumentPicker: typeof instrumentPicker;
  patchPicker: typeof patchPicker;
};
