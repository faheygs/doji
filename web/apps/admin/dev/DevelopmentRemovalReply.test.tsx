import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DevelopmentRemovalReply } from './DevelopmentRemovalReply';
import { removalEndpoint } from './removal-reply-client';

vi.mock('./RemovalSecurityCheck', () => ({
  RemovalSecurityCheck: ({ onToken }: { onToken(value: string): void }) => (
    <button onClick={() => onToken('synthetic-verification')}>Verify test</button>
  ),
}));
const id = '99510000-0000-4000-8000-000000000001';
const requestId = '99510000-0000-4000-8000-000000000002';
const at = '2026-12-05T12:00:00Z';
const conversation = {
  id,
  request_id: requestId,
  state: 'needs_information',
  message: 'Which post?',
  received_at: at,
  deadline_at: at,
  updated_at: at,
  messages: [{ id: requestId, sender: 'reviewer', at, body: 'Which post?' }],
};
const transport = vi.fn<typeof fetch>();
beforeEach(() => {
  transport.mockReset().mockImplementation(async () => {
    throw Error('Unmocked request');
  });
  vi.stubGlobal('fetch', transport);
});
afterEach(() => vi.unstubAllGlobals());
async function load() {
  render(<DevelopmentRemovalReply siteKey="test-key" />);
  fireEvent.change(screen.getByLabelText('Receipt reference'), { target: { value: id } });
  fireEvent.change(screen.getByLabelText('Private receipt code'), {
    target: { value: 'a'.repeat(64) },
  });
  transport.mockResolvedValueOnce(Response.json(conversation));
  fireEvent.click(screen.getByText('Verify test'));
  fireEvent.click(screen.getByRole('button', { name: 'Check request' }));
  await screen.findByLabelText('Your response');
}
it('never contacts Staging when the security configuration is absent', () => {
  render(<DevelopmentRemovalReply siteKey="" />);
  expect(screen.getByRole('button', { name: 'Check request' })).toBeDisabled();
  expect(transport).not.toHaveBeenCalled();
});
it('keeps an uncertain reply immutable and only retries on explicit action', async () => {
  await load();
  fireEvent.change(screen.getByLabelText('Your response'), {
    target: { value: 'The synthetic photo on the test profile.' },
  });
  fireEvent.click(screen.getByText('Verify test'));
  transport.mockRejectedValueOnce(Error('Connection interrupted'));
  fireEvent.click(screen.getByRole('button', { name: 'Send response' }));
  await screen.findByText('Connection interrupted');
  expect(transport).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText('Your response')).toBeDisabled();
  expect(screen.getByLabelText('Private receipt code')).toBeDisabled();
  const sent = JSON.parse(String(transport.mock.calls[1]![1]!.body));
  expect(transport.mock.calls[1]![0]).toBe(removalEndpoint);
  expect(transport.mock.calls[1]![1]!.credentials).toBe('omit');
  transport.mockResolvedValueOnce(
    Response.json({
      id,
      request_id: requestId,
      command_id: sent.commandId,
      outcome: 'saved',
      received_at: at,
    }),
  );
  fireEvent.click(screen.getByText('Verify test'));
  fireEvent.click(screen.getByRole('button', { name: 'Retry identical response' }));
  await screen.findByText('Your response was received and recorded for review.');
  expect(JSON.parse(String(transport.mock.calls[2]![1]!.body))).toEqual(sent);
  expect(transport).toHaveBeenCalledTimes(3);
  expect(screen.queryByLabelText('Your response')).not.toBeInTheDocument();
});
it('preserves typed text after a state conflict and requires a fresh authorized read', async () => {
  await load();
  fireEvent.change(screen.getByLabelText('Your response'), {
    target: { value: 'Preserve this response.' },
  });
  fireEvent.click(screen.getByText('Verify test'));
  transport.mockResolvedValueOnce(Response.json({ message: 'Request changed.' }, { status: 409 }));
  fireEvent.click(screen.getByRole('button', { name: 'Send response' }));
  await screen.findByText('Request changed.');
  expect(screen.queryByRole('button', { name: 'Send response' })).not.toBeInTheDocument();
  transport.mockResolvedValueOnce(Response.json(conversation));
  fireEvent.click(screen.getByText('Verify test'));
  fireEvent.click(screen.getByRole('button', { name: 'Check request' }));
  await waitFor(() =>
    expect(screen.getByLabelText('Your response')).toHaveValue('Preserve this response.'),
  );
});
