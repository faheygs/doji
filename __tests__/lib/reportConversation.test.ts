import { reportConversationPage, reportConversationReceipt, reportUuid } from '../../contracts/reportConversation';

const id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const reportId = 'bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const at = '2026-12-15T12:00:00Z';
const row = { id, report_id: reportId, question: 'Please clarify the reported content.',
  created_at: at, response: null, responded_at: null };
const page = { contract_version: 1, items: [row] };

test('conversation projects only reporter-visible fields and retains complete responses', () => {
  expect(reportConversationPage({ ...page, internal: 'private', items: [{ ...row, notes: 'private' }] }))
    .toEqual({ items: [row], hasMore: false });
  const answered = { ...row, response: 'Here is the additional context.', responded_at: at };
  expect(reportConversationPage({ ...page, items: [answered] }).items).toEqual([answered]);
  expect(reportConversationPage({ ...page, items: [] })).toEqual({ items: [], hasMore: false });
  expect(reportConversationPage({ ...page, items: [row, { ...row, id: reportId }] }, 1))
    .toEqual({ items: [row], hasMore: true });
  expect(reportUuid(id.toUpperCase())).toBe(true);
  expect(reportUuid(null)).toBe(false);
  expect(reportUuid('invalid')).toBe(false);
});

test('conversation rejects malformed envelopes, rows, timestamps and partial responses', () => {
  for (const value of [null, [], 'text', {}, { ...page, contract_version: 2 },
    { ...page, items: null }, { ...page, items: Array(22).fill(row) }])
    expect(() => reportConversationPage(value)).toThrow('could not be verified');
  for (const invalid of [null, [], { ...row, id: 'bad' }, { ...row, report_id: null },
    { ...row, question: null }, { ...row, question: 'x'.repeat(1001) },
    { ...row, created_at: null }, { ...row, created_at: 'bad' },
    { ...row, response: 'answer' }, { ...row, responded_at: at },
    { ...row, response: 'answer', responded_at: 'bad' },
    { ...row, response: 'x'.repeat(2001), responded_at: at }])
    expect(() => reportConversationPage({ ...page, items: [invalid] })).toThrow('could not be verified');
  expect(() => reportConversationPage({ ...page, items: [row, row] })).toThrow('Duplicate');
  const unicode = { ...row, question: '😀'.repeat(1000), response: '😀'.repeat(2000), responded_at: at };
  expect(reportConversationPage({ ...page, items: [unicode] }).items).toEqual([unicode]);
});

test('action receipts must match the exact request and report before confirming a write', () => {
  for (const replayed of [false, true])
    expect(reportConversationReceipt({ request_id: id, report_id: reportId, replayed, private: 'hidden' }, id, reportId))
      .toEqual({ requestId: id, reportId, replayed });
  for (const value of [null, [], {}, { request_id: 'other', report_id: reportId, replayed: false },
    { request_id: id, report_id: 'other', replayed: false },
    { request_id: id, report_id: reportId, replayed: 'false' }])
    expect(() => reportConversationReceipt(value, id, reportId)).toThrow('could not be confirmed');
});
