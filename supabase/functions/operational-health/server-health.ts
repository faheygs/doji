import { projectServerHealth, serverHealthProject, serverHealthUrl } from '../_shared/server-health-contract.ts';

type Config = { enabled?: string; snapshotEnabled?: string; environment?: string; supabaseUrl?: string; token?: string };
type Store = (args: { p_project_ref: string; p_observation: Record<string, unknown> }, signal: AbortSignal) => PromiseLike<{ error?: unknown; data?: unknown }>;

export async function boundedProviderBody(response: Response, signal: AbortSignal, maxBytes = 16384): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw Error('Missing body');
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const decoder = new TextDecoder(); let bytes = 0, text = '';
    while (!signal.aborted) {
      const part = await reader.read();
      if (signal.aborted) break;
      if (part.done) return JSON.parse(text + decoder.decode());
      bytes += part.value.byteLength;
      if (bytes > maxBytes) throw Error('Oversized aggregate');
      text += decoder.decode(part.value, { stream: true });
    }
    throw Error('Expired read');
  } finally { signal.removeEventListener('abort', cancel); cancel(); }
}

/** One bounded provider query per existing server check; never on a member request path. */
export async function captureServerHealth(config: Config, store: Store, upstream: typeof fetch = fetch, now = Date.now): Promise<boolean> {
  if (config.enabled !== 'true') return false;
  if (config.environment !== 'staging' || config.supabaseUrl !== `https://${serverHealthProject}.supabase.co`
    || config.snapshotEnabled !== 'true') return false;
  const at = now(), controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failure = 'configuration', phase = 'configuration', upstreamStatus: number | null = null;
  const operation = async (): Promise<Record<string, unknown>> => {
    if (!config.token) throw Error('Missing token');
    failure = 'network'; phase = 'headers';
    const response = await upstream(serverHealthUrl(at), { method: 'GET', redirect: 'error',
      headers: { authorization: `Bearer ${config.token}` }, signal: controller.signal });
    upstreamStatus = response.status;
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => undefined);
      failure = response.status === 401 || response.status === 403 ? 'access_denied' : response.status === 429 ? 'rate_limited' : 'provider_error';
      throw Error('Provider rejected read');
    }
    phase = 'body'; failure = 'invalid_response';
    const raw = await boundedProviderBody(response, controller.signal);
    if (controller.signal.aborted) throw Error('Expired read');
    return projectServerHealth(raw, at);
  };
  let observation: Record<string, unknown>;
  try {
    observation = await Promise.race([operation(), new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => { failure = 'timeout'; controller.abort(); reject(Error('Read deadline')); }, 5000);
    })]);
  } catch {
    observation = { status: 'unavailable', attempted_at: new Date(at).toISOString(), failure, phase,
      upstream_status: upstreamStatus, elapsed_ms: Math.min(5000, Math.max(0, now() - at)) };
  } finally { clearTimeout(timer); controller.abort(); }
  const writeController = new AbortController(); let writeTimer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(store({ p_project_ref: serverHealthProject, p_observation: observation }, writeController.signal))
        .then(result => !writeController.signal.aborted && !result.error && result.data === true, () => false),
      new Promise<boolean>(resolve => { writeTimer = setTimeout(() => { writeController.abort(); resolve(false); }, 1500); }),
    ]);
  } catch { return false; } finally { clearTimeout(writeTimer); writeController.abort(); }
}
