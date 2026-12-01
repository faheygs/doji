const { createHash }: typeof import('node:crypto') = require('node:crypto');

// Narrow Android backport of expo/expo#49324 (cc8beba505624f652de77ac197fc20033b1cd01d).
// The SDK 57.0.33 body consumers otherwise return partial success after an I/O
// failure. No client/pool/timeouts/retries change. Retire after SDK qualification.
const responseHash = 'dc0ef1165d12c1634bc0503bee9029a118c13561b38f9cea1d1d3b4d2f739e57';
const sinkHash = '0cd13c9e1707aab6970072ec40cc311ea6b555801e6a79c5867b05fd4d08a7c3';
const discard = '  fun discard() {\n    bodyQueue.clear()\n  }\n\n';
const waiter = '        response.waitForStates(listOf(ResponseState.BODY_COMPLETED)) {';
const repairedWaiter = `        response.waitForStates(
          listOf(ResponseState.BODY_COMPLETED, ResponseState.ERROR_RECEIVED)
        ) { state ->
          if (state == ResponseState.ERROR_RECEIVED) {
            promise.reject(response.error?.toCodedException() ?: FetchUnknownException())
            return@waitForStates
          }`;
const responseEdits = [
  ['import expo.modules.kotlin.AppContext\n',
    'import expo.modules.kotlin.AppContext\nimport expo.modules.kotlin.exception.toCodedException\n'],
  ['  fun startStreaming(): ByteArray? {\n',
    `  fun startStreaming(): ByteArray? {
    // A reader attached after failure must reject rather than await lost events.
    if (state == ResponseState.ERROR_RECEIVED) {
      throw error?.toCodedException() ?: FetchUnknownException()
    }
`],
  ['      if (this@NativeResponse.state == ResponseState.BODY_STREAMING_STARTED) {\n',
    `      // Preserve the pump/cancellation error; partial bytes are not success.
      if (this@NativeResponse.state == ResponseState.ERROR_RECEIVED) {
        sink.discard()
        emit("readyForJSFinalization")
        return@launch
      }
      if (this@NativeResponse.state == ResponseState.BODY_STREAMING_STARTED) {
`],
] as const;

function originalFetchModule(source: string): string {
  return source.replace(/\r\n/g, '\n').replaceAll(repairedWaiter, waiter);
}

function repairFetchModule(source: string): string {
  const original = originalFetchModule(source);
  if (original.split(waiter).length !== 3) throw Error('Expected two Expo buffered body consumers');
  return original.replaceAll(waiter, repairedWaiter);
}

function repairNativeResponse(source: string, version: string): string {
  if (version !== '57.0.33') throw Error('Expo response repair requires SDK source compatibility review');
  let original = source.replace(/\r\n/g, '\n');
  for (const [before, after] of responseEdits) original = original.replace(after, before);
  if (createHash('sha256').update(original).digest('hex') !== responseHash) {
    throw Error('Expo response source changed: review body repair before building');
  }
  for (const [before, after] of responseEdits) original = original.replace(before, after);
  return original;
}

function repairResponseSink(source: string, version: string): string {
  if (version !== '57.0.33') throw Error('Expo sink repair requires SDK source compatibility review');
  const original = source.replace(/\r\n/g, '\n').replace(discard, '');
  if (createHash('sha256').update(original).digest('hex') !== sinkHash) {
    throw Error('Expo sink source changed: review body repair before building');
  }
  return original.replace('  fun finalize(', discard + '  fun finalize(');
}

module.exports = { originalFetchModule, repairFetchModule, repairNativeResponse, repairResponseSink };
export type FetchBodyRepair = {
  originalFetchModule: typeof originalFetchModule;
  repairFetchModule: typeof repairFetchModule;
  repairNativeResponse: typeof repairNativeResponse;
  repairResponseSink: typeof repairResponseSink;
};
