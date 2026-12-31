import { observedMemberFetch } from './memberReadDiagnostics';
import { observeRefreshTransport } from './sessionRefreshMonitoring';
import { RequestTimeoutError, type TimeoutBoundary } from './requestTimeout';

const SUPABASE_REQUEST_TIMEOUT_MS = 15_000;

function isAuthRequest(input: RequestInfo | URL): boolean {
  const url = new URL(
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
  );
  return (
    url.origin === new URL(process.env.EXPO_PUBLIC_SUPABASE_URL!).origin &&
    url.pathname.startsWith('/auth/v1/')
  );
}

/** Reads supply a deadline spanning auth, transport and body consumption.
 * Pass that signal through unchanged: detaching it at response headers used to
 * leave PostgREST's subsequent body read disconnected from cancellation.
 * Auth consumes JSON while holding its SDK lock. Keep its body inside the same
 * deadline; headers alone are not completion. Other caller-owned bodies stay streaming.
 */
export async function boundedSupabaseFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  if (init.signal) {
    // Supabase obtains the token before invoking custom fetch. A read may have
    // already expired while waiting; never dispatch it after the lock releases.
    if (init.signal.aborted)
      throw Object.assign(new Error('Request cancelled'), { name: 'AbortError', abortSource: 'parent' });
    return observeRefreshTransport(input, () => observedMemberFetch(input, init));
  }
  const controller = new AbortController();
  const deadline = Date.now() + SUPABASE_REQUEST_TIMEOUT_MS;
  let boundary: TimeoutBoundary = 'response_headers';
  const timeoutError = () => new RequestTimeoutError(SUPABASE_REQUEST_TIMEOUT_MS, boundary);
  const assertWithinDeadline = () => {
    // Foreground return can deliver native results before suspended JS timers run.
    if (controller.signal.aborted || Date.now() >= deadline) {
      controller.abort();
      throw timeoutError();
    }
  };
  let timeout: ReturnType<typeof setTimeout>;
  const expired = new Promise<never>((_resolve, reject) => {
    timeout = setTimeout(() => {
      // Native cancellation is best effort. Settle the SDK's wait even if the
      // native promise never rejects, and never admit a late session response.
      reject(timeoutError());
      controller.abort();
    }, SUPABASE_REQUEST_TIMEOUT_MS);
  });
  try {
    return await observeRefreshTransport(input, () => Promise.race([
        expired,
        (async () => {
          const response = await fetch(input, { ...init, signal: controller.signal });
          assertWithinDeadline();
          if (!isAuthRequest(input) || [204, 205, 304].includes(response.status)) return response;
          boundary = 'response_body';
          const body = await response.text();
          assertWithinDeadline();
          // Auth's fetch contract consumes status, headers and JSON only. Buffer just
          // this small JSON response, not Storage/Edge/RPC bodies or uploads.
          return new Response(body, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers,
          });
        })(),
      ]));
  } finally {
    clearTimeout(timeout!);
  }
}
