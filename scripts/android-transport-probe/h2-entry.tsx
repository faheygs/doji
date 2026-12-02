import { registerRootComponent } from 'expo';
import { fetch as expoFetch } from 'expo/fetch';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

type Result = { path: string; outcome: string; bytes?: number; headersMs?: number; ms: number };
async function attempt(path: string, budget = 8000): Promise<Result> {
  const controller = new AbortController();
  const start = Date.now();
  let headersMs: number | undefined;
  const deadline = setTimeout(() => controller.abort(), budget);
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const read = async (): Promise<Result> => {
    try {
      const response = await expoFetch(`https://127.0.0.1:18790/rest/v1/${path}`, {
        signal: controller.signal, ...(path === 'command' ? { method: 'POST', body: '{}' } : {}),
      });
      headersMs = Date.now() - start;
      const bytes = (await response.text()).length;
      return { path, outcome: 'resolved', bytes, headersMs, ms: Date.now() - start };
    } catch (error) {
      return { path, outcome: error instanceof Error ? error.name : 'rejected', headersMs, ms: Date.now() - start };
    }
  };
  try {
    return await Promise.race([read(), new Promise<Result>(resolve => {
      watchdog = setTimeout(() => resolve({ path, outcome: 'watchdog', headersMs, ms: Date.now() - start }), 10000);
    })]);
  } finally { clearTimeout(deadline); clearTimeout(watchdog); }
}
async function run() {
  if (__DEV__ || !Object.is(global.fetch, expoFetch)) throw Error('Requires release Expo transport');
  const results = [await attempt('healthy'), await attempt('cut')];
  await new Promise(resolve => { setTimeout(resolve, 1100); });
  for (let i = 0; i < 3; i++) results.push(await attempt('healthy'));
  const command = attempt('command');
  await new Promise(resolve => { setTimeout(resolve, 100); });
  results.push(await attempt('stall', 200), await command);
  // Shared dead connection with several allocations, then concurrent recovery.
  const cut = attempt('cut');
  await new Promise(resolve => { setTimeout(resolve, 300); });
  const interrupted = await Promise.all(Array.from({ length: 4 }, () => attempt('healthy')));
  results.push(await cut, ...interrupted.map(result => ({ ...result, path: 'interrupted' })));
  results.push(...await Promise.all(Array.from({ length: 20 }, () => attempt('healthy'))));
  const failures = results.filter(result => ['cut', 'stall', 'interrupted'].includes(result.path)
    ? result.outcome === 'resolved' || result.outcome === 'watchdog'
    : result.outcome !== 'resolved' || result.bytes !== 11).length;
  await expoFetch('http://127.0.0.1:18789/results', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ suite: 'http2-concurrent', release: !__DEV__, results, failures }),
  });
  return `${results.length} HTTP/2 checks; ${failures} failures`;
}
function Probe() {
  const [result, setResult] = useState('Checking interrupted HTTP/2 connection recovery…');
  useEffect(() => { void run().then(setResult, error => setResult(String(error))); }, []);
  return <View style={{ padding: 32, paddingTop: 80 }}><Text>{result}</Text></View>;
}
registerRootComponent(Probe);
