import type { Event, Integration } from '@sentry/core';

type RuntimeLocation = { exception: number; frame: number; line?: number; offset?: number };
const usesRuntimeLocations = () => process.env.EXPO_PUBLIC_APP_ENV === 'staging' ||
  process.env.EXPO_PUBLIC_APP_ENV === 'production';

/** Only existing stack coordinates, never arbitrary scope data, survive sanitizers. */
export function hermesRuntimeFrameExtra(event: Pick<Event, 'extra'>): Event['extra'] {
  if (!usesRuntimeLocations()) return undefined;
  const value = event.extra?.hermes_runtime_frames;
  if (!Array.isArray(value)) return undefined;
  const locations: RuntimeLocation[] = [];
  for (const item of value.slice(0, 1000)) {
    if (!item || typeof item !== 'object') continue;
    const valid = (key: string) => Number.isSafeInteger(item[key]) && item[key] >= 0 && item[key] <= 0xffffffff;
    if (!valid('exception') || !valid('frame')) continue;
    locations.push({ exception: item.exception, frame: item.frame,
      ...(valid('line') ? { line: item.line } : {}), ...(valid('offset') ? { offset: item.offset } : {}) });
  }
  return locations.length ? { hermes_runtime_frames: locations } : undefined;
}

/** SDK 7.11 rewrites Expo Hermes runtime frames to the application bundle before
 * its InternalBytecode exclusion. Runtime bytecode offsets are not locations in
 * the application's source map; retain them separately from source coordinates.
 * Application/native frame handling and column conversion stay with the SDK.
 */
export function preserveHermesRuntimeFrames(integrations: Integration[]): Integration[] {
  return integrations.map(integration => {
    if (integration.name !== 'RewriteFrames' || !integration.processEvent) return integration;
    const processEvent = integration.processEvent.bind(integration);
    return {
      ...integration,
      async processEvent(event, hint, client) {
        const runtimeFrames: RuntimeLocation[] = [];
        event.exception?.values?.forEach((exception, exceptionIndex) => {
          exception.stacktrace?.frames?.forEach((frame, frameIndex) => {
            if (frame.platform === 'java' || frame.platform === 'cocoa') return;
            if (/(?:^|[ /\\])InternalBytecode\.js$/.test(frame.filename ?? '')) {
              runtimeFrames.push({ exception: exceptionIndex, frame: frameIndex, line: frame.lineno, offset: frame.colno });
            }
          });
        });
        const result = await processEvent(event, hint, client);
        for (const position of runtimeFrames) {
          const frame = result?.exception?.values?.[position.exception]?.stacktrace?.frames?.[position.frame];
          if (frame) {
            frame.filename = 'app:///InternalBytecode.js';
            frame.in_app = false;
            delete frame.abs_path;
            if (usesRuntimeLocations()) {
              // Sentry's JS processor ignores in_app for map lookup and reclassifies
              // app: paths. Keep this engine frame, but not fictitious JS source
              // coordinates. Original zero-based bytecode offsets remain inspectable.
              frame.filename = 'InternalBytecode.js';
              frame.abs_path = 'InternalBytecode.js';
              delete frame.lineno;
              delete frame.colno;
            }
          }
        }
        if (result && runtimeFrames.length && usesRuntimeLocations()) {
          result.extra = { ...result.extra, ...hermesRuntimeFrameExtra({ extra: { hermes_runtime_frames: runtimeFrames } }) };
        }
        return result;
      },
    };
  });
}
