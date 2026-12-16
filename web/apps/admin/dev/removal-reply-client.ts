import { safetyConversationResult } from '../../../../supabase/functions/_shared/safety-removal-conversation';

export const removalEndpoint =
  'https://ohrcupagdoilkwhecict.supabase.co/functions/v1/safety-removal';
export type RemovalConversation = Extract<
  ReturnType<typeof safetyConversationResult>,
  { messages: unknown }
>;
export type ReplyIntent = Readonly<{
  id: string;
  secret: string;
  requestId: string;
  commandId: string;
  message: string;
}>;

export async function sendRemovalReceipt(
  input:
    | { id: string; secret: string; action: 'conversation' }
    | (ReplyIntent & { action: 'reply' }),
  verification: string,
  upstream: typeof fetch = fetch,
) {
  if (!/^[a-f0-9-]{36}$/i.test(input.id) || !/^[a-f0-9]{64}$/.test(input.secret) || !verification)
    throw Error('Enter your receipt reference, private code and complete the security check.');
  const response = await upstream(removalEndpoint, {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, verification }),
    signal: AbortSignal.timeout(20000),
  });
  const value: unknown = await response.json();
  if (!response.ok) {
    const message =
      value && typeof value === 'object' && 'message' in value && typeof value.message === 'string'
        ? value.message
        : 'The response could not be confirmed. Retry unchanged.';
    throw Object.assign(Error(message), { status: response.status });
  }
  return safetyConversationResult(
    value,
    input.id,
    input.action === 'reply',
    input.action === 'reply' ? input.requestId : undefined,
    input.action === 'reply' ? input.commandId : undefined,
  );
}
