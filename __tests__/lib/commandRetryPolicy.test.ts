import { AUTHENTICATED_COMMAND_NAMES } from '../../contracts/authenticatedCommands';
import { executeCommand } from '../../lib/commandGateway';

jest.mock('../../lib/supabase', () => ({ supabase: { auth: {
  getSession: jest.fn().mockResolvedValue({
    data: { session: { access_token: 'synthetic-token' } }, error: null,
  }),
  refreshSession: jest.fn(),
} } }));
jest.mock('../../lib/apiFailureTelemetry', () => ({
  ...jest.requireActual('../../lib/apiFailureTelemetry'), reportApiFailure: jest.fn(),
}));
jest.mock('../../lib/releaseIdentity', () => ({
  mobileReleaseIdentity: () => ({ platform: 'test', releaseChannel: 'test' }),
}));

const technicalReceipts = new Set([
  'clear_notification_history', 'dismiss_notification', 'mark_notification_center_opened',
  'mark_notification_attention_seen', 'mark_moderation_notice_read', 'sync_notification_center_state',
  'register_native_push_endpoint', 'register_native_push_endpoint_v2',
  'register_native_push_endpoint_v3', 'unregister_push_installation',
]);
const consequential = AUTHENTICATED_COMMAND_NAMES.filter(name => !technicalReceipts.has(name));
const originalFetch = global.fetch;
const originalUrl = process.env.EXPO_PUBLIC_COMMAND_GATEWAY_URL;

beforeEach(() => {
  process.env.EXPO_PUBLIC_COMMAND_GATEWAY_URL = 'https://commands.invalid';
});
afterEach(() => {
  global.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_COMMAND_GATEWAY_URL;
  else process.env.EXPO_PUBLIC_COMMAND_GATEWAY_URL = originalUrl;
});

test.each(consequential)('%s never automatically replays after an ambiguous transport result', async name => {
  for (const failure of ['network', 408, 425, 429, 500, 503] as const) {
    global.fetch = failure === 'network'
      ? jest.fn().mockRejectedValue(new Error('synthetic connection loss'))
      : jest.fn().mockResolvedValue({ ok: false, status: failure, text: async () => '' });
    // Deliberately minimal at this mocked transport boundary: runtime retry policy
    // cannot depend on a caller's payload validity or presence of a command key.
    const args = { p_idempotency_key: 'synthetic-original-intent' } as never;
    const result = await executeCommand(name, args);
    expect(result.data).toBeNull();
    expect(result.error).not.toBeNull();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(jest.mocked(global.fetch).mock.calls[0][1]?.body as string)).toEqual(args);
  }
});
