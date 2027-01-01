import { investigationQuery, projectInvestigation, requestQueries, mergeInvestigation } from '../_shared/request-investigation-contract.ts';
import { gatewayHealthEndpoint } from '../_shared/gateway-health-contract.ts';
import { boundedProviderBody } from './server-health.ts';
type Config = { enabled?: string; snapshotEnabled?: string; environment?: string; supabaseUrl?: string; token?: string };
type Store = (args: { p_project_ref: string; p_observation: Record<string, unknown> }, signal: AbortSignal) => PromiseLike<{ error?: unknown; data?: unknown }>;
export async function captureRequestInvestigation(config: Config, store: Store, upstream: typeof fetch = fetch, now = Date.now) {
  const project = 'ohrcupagdoilkwhecict';
  if (config.enabled !== 'true' || config.snapshotEnabled !== 'true' || config.environment !== 'staging'
    || config.supabaseUrl !== `https://${project}.supabase.co`) return false;
  const at = now(), controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined, failure = 'configuration';
  let observation: Record<string, unknown>;
  try {
    if (!config.token) throw Error('Missing token');
    failure = 'network';
    const rows = await Promise.race([Promise.all(requestQueries.map(async kind => {
      const response = await upstream(gatewayHealthEndpoint, { method: 'POST', redirect: 'error', signal: controller.signal,
        headers: { authorization: `Bearer ${config.token}`, 'content-type': 'application/json' }, body: JSON.stringify(investigationQuery(kind, at)) });
      if (response.status !== 200) {
        void response.body?.cancel().catch(() => undefined);
        failure = [401, 403].includes(response.status) ? 'access_denied' : response.status === 429 ? 'rate_limited' : 'provider_error';
        throw Error('Read unavailable');
      }
      try { return projectInvestigation(await boundedProviderBody(response, controller.signal, 65536), kind); }
      catch { if (!controller.signal.aborted) failure = 'invalid_response'; throw Error('Invalid aggregate'); }
    })), new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => { failure = 'timeout'; controller.abort(); reject(Error('Deadline')); }, 5000);
    })]);
    observation = { status: 'ready', attempted_at: new Date(at).toISOString(), window_start: new Date(at - 360000).toISOString(),
      window_end: new Date(at - 60000).toISOString(), rows: mergeInvestigation(rows.flat()) };
  } catch { observation = { status: 'unavailable', attempted_at: new Date(at).toISOString(), failure }; }
  finally { clearTimeout(timer); controller.abort(); }
  const write = new AbortController(); let writeTimer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([
    Promise.resolve(store({ p_project_ref: project, p_observation: observation }, write.signal)).then(r => !write.signal.aborted && !r.error && r.data === true, () => false),
    new Promise<boolean>(resolve => { writeTimer = setTimeout(() => { write.abort(); resolve(false); }, 1500); }),
  ]); } catch { return false; } finally { clearTimeout(writeTimer); write.abort(); }
}
