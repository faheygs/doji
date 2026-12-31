import { observeRefreshAuthEvent, observeRefreshTransport } from '../../lib/sessionRefreshMonitoring';
import { accountOperation } from '../../lib/accountMonitoring';
jest.mock('../../lib/accountMonitoring', () => ({ accountOperation: jest.fn(() => ({ begin: jest.fn(() => ({ finish: jest.fn() })), reset: jest.fn() })) }));
const url = 'https://ohrcupagdoilkwhecict.supabase.co/auth/v1/token?grant_type=refresh_token';
const monitor = jest.mocked(accountOperation).mock.results[0].value as ReturnType<typeof accountOperation>;
test('HTTP success alone is not token renewal; SDK event confirms without another auth call', async () => {
  const response = { ok: true, status: 200 } as Response, send = jest.fn(async () => response);
  expect(await observeRefreshTransport(url, send)).toBe(response);
  const observer = jest.mocked(monitor.begin).mock.results.at(-1)!.value;
  expect(observer.finish).not.toHaveBeenCalled();
  observeRefreshAuthEvent('TOKEN_REFRESHED'); expect(observer.finish).toHaveBeenCalledWith('confirmed');
  expect(send).toHaveBeenCalledTimes(1);
});
test('transport failures retain original error and unrelated requests are not observed', async () => {
  const error = Error('synthetic');
  await expect(observeRefreshTransport(url, async () => { throw error; })).rejects.toBe(error);
  const observer = jest.mocked(monitor.begin).mock.results.at(-1)!.value;
  expect(observer.finish).toHaveBeenCalledWith('failed');
  const count = jest.mocked(monitor.begin).mock.calls.length;
  await observeRefreshTransport(url.replace('ohrcupagdoilkwhecict', 'tvixsmqxotuvyjqzmjla'), async () => ({ ok: true }) as Response);
  expect(jest.mocked(monitor.begin).mock.calls).toHaveLength(count);
  observeRefreshAuthEvent('SIGNED_OUT'); expect(monitor.reset).toHaveBeenCalled();
});
