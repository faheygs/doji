import { accountOperation } from './accountMonitoring';

const refresh = accountOperation('session_refresh');
let pending: ReturnType<typeof refresh.begin> | null = null;
export function observeRefreshAuthEvent(event: string): void {
  if (event === 'TOKEN_REFRESHED') { pending?.finish('confirmed'); pending = null; }
  if (event === 'SIGNED_OUT') { pending = null; refresh.reset(); }
}
export async function observeRefreshTransport(input: RequestInfo | URL, send: () => Promise<Response>): Promise<Response> {
  const observation = sessionRefreshObservation(input);
  try {
    const response = await send();
    if (!response.ok) observation?.finish(response.status === 400 || response.status === 401 ? 'rejected' : 'failed');
    return response;
  } catch (error) {
    observation?.finish('failed');
    throw error;
  }
}
/** Observe only the existing token-renewal response; never read bodies, credentials or alter retries. */
export function sessionRefreshObservation(input: RequestInfo | URL) {
  try {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    if (url.origin !== 'https://ohrcupagdoilkwhecict.supabase.co' ||
      url.pathname !== '/auth/v1/token' || url.searchParams.get('grant_type') !== 'refresh_token') return null;
    const observation = refresh.begin();
    pending = observation;
    return observation;
  } catch { return null; }
}
