import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Execute the emitted module graph, not the source graph used by Vitest. Shared
// chunk cycles can pass size/source tests but fail before React renders anything.
const { JSDOM, VirtualConsole } = createRequire(import.meta.url)('jsdom');
const failures: Error[] = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error: Error) => failures.push(error));
const dom = new JSDOM('<!doctype html><div id="root"></div>', {
  url: 'http://localhost.invalid/',
  virtualConsole,
});
for (const key of [
  'window',
  'document',
  'location',
  'navigator',
  'HTMLElement',
  'Element',
  'Node',
  'MutationObserver',
  'getComputedStyle',
]) {
  Object.defineProperty(globalThis, key, { configurable: true, value: dom.window[key] });
}
let requests = 0;
const denyNetwork = () => {
  requests += 1;
  throw Error('Unmocked network is forbidden in artifact initialization');
};
globalThis.fetch = async () => denyNetwork();
dom.window.fetch = globalThis.fetch;
dom.window.XMLHttpRequest = class {
  constructor() {
    denyNetwork();
  }
};
dom.window.WebSocket = dom.window.XMLHttpRequest;
const directory = resolve(process.argv[2]!);
const review = process.argv[3] === 'review';
const html = readFileSync(resolve(directory, review ? 'review.html' : 'connected.html'), 'utf8');
const entry = html
  .match(/src="([^\"]+\.js)"/)?.[1]
  ?.split('/')
  .at(-1);
assert.ok(entry, 'Missing connected entry');
const expected = `${review ? 'Moderation' : 'Admin'} is not configured for this environment. No session or API request was made.`;
try {
  await import(pathToFileURL(resolve(directory, 'assets', entry)).href);
  for (const file of readdirSync(resolve(directory, 'assets'))) {
    if (file.endsWith('.js') && file !== entry) {
      await import(pathToFileURL(resolve(directory, 'assets', file)).href);
    }
  }
  await new Promise<void>((done, reject) => {
    const observer = new MutationObserver(check);
    const timer = setTimeout(() => {
      observer.disconnect();
      reject(Error('Emitted entry did not render its unconfigured boundary'));
    }, 5_000);
    function check() {
      if (document.body.textContent?.includes(expected)) {
        clearTimeout(timer);
        observer.disconnect();
        done();
      }
    }
    observer.observe(document.body, { childList: true, subtree: true });
    check();
  });
  assert.deepEqual(failures, [], 'Emitted modules must initialize without runtime errors');
  assert.equal(requests, 0, 'Unconfigured artifact must never contact a backend');
  console.log(
    'Emitted entry and deferred modules initialize; unconfigured boundary renders offline.',
  );
} finally {
  dom.window.close();
}
