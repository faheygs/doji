import { registerRootComponent } from 'expo';
import { fetch as expoFetch } from 'expo/fetch';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

const origin = 'http://127.0.0.1:18789';
type Mode = 'text' | 'arrayBuffer' | 'stream' | 'delayed-stream';
type Result = { test: string; outcome: string; bytes?: number; ms: number; headersMs?: number };
async function attempt(path: string, mode: Mode, abort: boolean): Promise<Result> {
  const started = Date.now();
  const controller = new AbortController();
  let headersMs: number | undefined;
  let cancel: ReturnType<typeof setTimeout> | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const test = `${path}/${mode}/${abort ? 'abort' : 'complete'}`;
  const read = async (): Promise<Result> => {
    try {
      const response = await expoFetch(`${origin}/${path}`, { signal: controller.signal });
      headersMs = Date.now() - started;
      if (abort) cancel = setTimeout(() => controller.abort(), 250);
      let bytes = 0;
      if (mode === 'text') bytes = (await response.text()).length;
      else if (mode === 'arrayBuffer') bytes = (await response.arrayBuffer()).byteLength;
      else {
        if (mode === 'delayed-stream') await new Promise(resolve => { setTimeout(resolve, 400); });
        const reader = response.body!.getReader();
        try {
          while (true) {
            const chunk = await reader.read();
            if (chunk.done) break;
            bytes += chunk.value.byteLength;
          }
        } finally { reader.releaseLock(); }
      }
      return { test, outcome: 'resolved', bytes, ms: Date.now() - started, headersMs };
    } catch (error) {
      return { test, outcome: error instanceof Error ? error.name : 'rejected', ms: Date.now() - started, headersMs };
    }
  };
  try {
    return await Promise.race([read(), new Promise<Result>(resolve => {
      watchdog = setTimeout(() => {
        controller.abort();
        resolve({ test, outcome: 'watchdog', ms: Date.now() - started, headersMs });
      }, 4000);
    })]);
  } finally { clearTimeout(cancel); clearTimeout(watchdog); }
}

async function run() {
  if (__DEV__ || !Object.is(global.fetch, expoFetch)) throw Error('Requires release Expo transport');
  const results: Result[] = [];
  for (const mode of ['text', 'arrayBuffer', 'stream', 'delayed-stream'] as const) {
    results.push(await attempt('healthy', mode, false));
    results.push(await attempt('truncate', mode, false));
    results.push(await attempt('stall', mode, true));
    results.push(await attempt('healthy', mode, false));
  }
  results.push(...await Promise.all(Array.from({ length: 20 }, () => attempt('healthy', 'text', false))));
  const failures = results.filter(result => result.test.startsWith('healthy')
    ? result.outcome !== 'resolved' || result.bytes !== 11
    : result.outcome === 'resolved' || result.outcome === 'watchdog');
  await expoFetch(`${origin}/results`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ release: !__DEV__, results, failures: failures.length }),
  });
  return `${results.length} cases; ${failures.length} failures`;
}

function Probe() {
  const [result, setResult] = useState('Running loopback transport checks…');
  useEffect(() => { void run().then(setResult, error => setResult(String(error))); }, []);
  return <View style={{ padding: 32, paddingTop: 80 }}><Text>{result}</Text></View>;
}
registerRootComponent(Probe);
