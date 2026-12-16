import { expect, it } from 'vitest';
import type { ModerationInput } from '@doji/portal-data/moderation-command';
import { recalledModeration, rememberModeration } from './moderation-recovery';

it('isolates record and identity epochs, retains exact intent and clears a confirmed receipt', () => {
  const session = { subject: 'synthetic', epoch: 'one' };
  const input: ModerationInput = Object.freeze({
    kind: 'appeal',
    id: '99999999-9999-4999-8999-999999999999',
    action: 'uphold',
    reason: 'Synthetic decision reason',
    decisionId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    restricted: false,
    key: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  });
  rememberModeration(session, 'appeal:one', input);
  expect(recalledModeration(session, 'appeal:one')).toBe(input);
  expect(recalledModeration(session, 'appeal:two')).toBeNull();
  expect(recalledModeration({ ...session, epoch: 'two' }, 'appeal:one')).toBeNull();
  expect(recalledModeration(null, 'appeal:one')).toBeNull();
  rememberModeration(session, 'appeal:one', null);
  expect(recalledModeration(session, 'appeal:one')).toBeNull();
});
