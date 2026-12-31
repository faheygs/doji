import { createProfileUpdater } from '../../lib/profileUpdate';
import { executeCommand } from '../../lib/commandGateway';
import { mobileDiagnosticSnapshot, recordAccountObservation } from '../../lib/mobileDiagnosticContext';
import type { Profile } from '../../types/database';

jest.mock('../../lib/commandGateway', () => ({ executeCommand: jest.fn() }));
jest.mock('../../lib/contentFilter', () => ({ filterContent: () => ({ ok: true }) }));
jest.mock('../../lib/submissionReportStorage', () => ({ stagingSubmissionReportingEnabled: () => true }));
jest.mock('../../lib/mobileDiagnosticContext', () => ({
  mobileDiagnosticSnapshot: jest.fn(), recordAccountObservation: jest.fn(),
}));
const command = jest.mocked(executeCommand);
const records = jest.mocked(recordAccountObservation);
const profile = { id: 'synthetic-profile', bio: 'Synthetic monitoring check' } as Profile;
const failure = (code: string) => ({ code, message: 'synthetic', details: null, hint: null });
function fixture() {
  const confirmed = jest.fn();
  return { confirmed, updater: createProfileUpdater({
    userId: () => profile.id, state: jest.fn(), confirmed,
  }) };
}
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(mobileDiagnosticSnapshot).mockReturnValue({ session_id: 'synthetic-session', authenticated: true });
  command.mockResolvedValue({ data: profile, error: null });
});

test('unconfirmed save and explicit identical retry share one monitoring history', async () => {
  const { updater } = fixture();
  command.mockResolvedValueOnce({ data: null, error: failure('DOJI_COMMAND_TIMEOUT') });
  await expect(updater.update({ bio: profile.bio })).rejects.toMatchObject({ code: 'DOJI_COMMAND_TIMEOUT' });
  expect(command).toHaveBeenCalledTimes(1);
  expect(records.mock.calls[0][2]).toBe('unconfirmed');
  await updater.retry();
  expect(command.mock.calls[1][1]).toEqual(command.mock.calls[0][1]);
  expect(records.mock.calls.map(call => call[2])).toEqual(['unconfirmed', 'confirmed']);
  expect(records.mock.calls[1][0]).toBe(records.mock.calls[0][0]);
  expect(records.mock.calls.every(call => call[1] === 'profile_save')).toBe(true);
  expect(JSON.stringify(records.mock.calls)).not.toContain(profile.bio);
  await updater.update({ display_name: 'Synthetic name' });
  expect(records.mock.calls[2][0]).not.toBe(records.mock.calls[0][0]);
});

test('a validation rejection is not a transport failure or a recoverable incident', async () => {
  const { updater } = fixture();
  command.mockResolvedValueOnce({ data: null, error: failure('23505') });
  await expect(updater.update({ username: 'synthetic' })).rejects.toMatchObject({ code: '23505' });
  await updater.update({ display_name: 'Synthetic name' });
  expect(records.mock.calls.map(call => call[2])).toEqual(['rejected', 'confirmed']);
  expect(records.mock.calls[1][0]).not.toBe(records.mock.calls[0][0]);
});

test('a confirmed save followed by a UI failure is not reported as a failed write', async () => {
  const { updater, confirmed } = fixture();
  confirmed.mockImplementation(() => { throw Error('Synthetic follow-up failure'); });
  await expect(updater.update({ bio: profile.bio })).rejects.toThrow('Synthetic follow-up failure');
  expect(records.mock.calls.map(call => call[2])).toEqual(['confirmed']);
});

test('reset discards a late save observation without changing command lifetime fencing', async () => {
  const { updater } = fixture();
  let release!: (value: { data: Profile; error: null }) => void;
  command.mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
  const pending = updater.update({ bio: profile.bio });
  await Promise.resolve();
  updater.reset();
  release({ data: profile, error: null });
  await expect(pending).rejects.toThrow('account changed');
  expect(records).not.toHaveBeenCalled();
});
