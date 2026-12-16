import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ReportConversationHistory } from '../src/review/ReportConversationHistory';
import type { ReportInformation } from '../../../../contracts/reportConversation';

const latest: ReportInformation = {
  id: 'request-2',
  report_id: 'report',
  question: 'Please clarify the latest incident.',
  created_at: '2026-11-23T18:00:00Z',
  response: 'Here is the complete response.',
  responded_at: '2026-11-23T18:05:00Z',
};
const earlier: ReportInformation = {
  ...latest,
  id: 'request-1',
  question: 'An earlier question.',
  response: 'An earlier answer.',
  created_at: '2026-11-23T17:00:00Z',
  responded_at: '2026-11-23T17:05:00Z',
};
const props = {
  rows: [latest, earlier],
  waiting: false,
  reporter: 'Test Reporter',
  hasMore: false,
  loadingMore: false,
  loadMore: vi.fn(),
};

it('groups the latest request and reply as left-aligned messages with sender and time', () => {
  render(<ReportConversationHistory {...props} rows={[earlier, latest]} />);
  const items = within(screen.getByRole('list', { name: 'Exchange messages' })).getAllByRole(
    'listitem',
  );
  expect(within(items[0]!).getByText(latest.question)).toBeVisible();
  expect(within(items[0]!).getByText('Doji moderation')).toBeVisible();
  expect(within(items[1]!).getByText(latest.response!)).toBeVisible();
  expect(within(items[1]!).getByText('Test Reporter')).toBeVisible();
  items.forEach((item) => expect(item.querySelector('time')).toHaveAttribute('datetime'));
  expect(screen.getByRole('region', { name: 'Reporter message thread' })).toHaveAttribute(
    'tabindex',
    '0',
  );
  expect(screen.queryByRole('button', { name: 'Latest message' })).not.toBeInTheDocument();
});
it('keeps earlier exchanges collapsed and retains their expansion through live updates', () => {
  const { rerender } = render(<ReportConversationHistory {...props} />);
  expect(screen.getByText(earlier.question)).not.toBeVisible();
  const toggle = screen.getByRole('button', { name: /Earlier exchange/ });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText(earlier.question)).toBeVisible();
  rerender(
    <ReportConversationHistory
      {...props}
      rows={[{ ...latest, response: 'Updated reply' }, earlier]}
    />,
  );
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Updated reply')).toBeVisible();
});
it('updates waiting to a response without removing the request', () => {
  const { rerender } = render(
    <ReportConversationHistory
      {...props}
      waiting
      rows={[{ ...latest, response: null, responded_at: null }]}
    />,
  );
  expect(screen.getByText('Awaiting response')).toBeVisible();
  rerender(<ReportConversationHistory {...props} rows={[latest]} />);
  expect(screen.getByText(latest.response!)).toBeVisible();
  expect(screen.getByText(latest.question)).toBeVisible();
  expect(screen.getByText('Response received')).toBeVisible();
});
it('loads older pages explicitly and prevents duplicate loading clicks', () => {
  const loadMore = vi.fn();
  const { rerender } = render(<ReportConversationHistory {...props} hasMore loadMore={loadMore} />);
  expect(loadMore).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Load earlier requests' }));
  expect(loadMore).toHaveBeenCalledTimes(1);
  rerender(<ReportConversationHistory {...props} hasMore loadingMore loadMore={loadMore} />);
  expect(screen.getByRole('button', { name: 'Loading earlier requests…' })).toBeDisabled();
});
it('keeps the empty state distinct', () => {
  render(<ReportConversationHistory {...props} rows={[]} />);
  expect(screen.getByText('No information requests.')).toBeVisible();
  expect(screen.queryByText('Response received')).not.toBeInTheDocument();
});
