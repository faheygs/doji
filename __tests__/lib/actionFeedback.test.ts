import { actionFailureMessage, isDefiniteActionRejection } from '../../lib/actionFeedback';

test.each([
  new Error('timeout'),
  { status: 500 },
  { status: 408 },
  null,
  'private transport detail',
])('does not mislabel an uncertain write as rejected: %j', (error) => {
  expect(isDefiniteActionRejection(error)).toBe(false);
  expect(actionFailureMessage('Comment submission', error)).toContain('could not be confirmed');
});
test('handles transport envelopes without leaking raw messages or inventing a cause', () => {
  expect(
    actionFailureMessage('Appeal submission', {
      code: '42501',
      message: 'secret database details',
    }),
  ).toContain('Appeal submission was not allowed');
  expect(actionFailureMessage('Purchase', { status: 500, message: 'secret' })).not.toMatch(
    /secret|balance/,
  );
  expect(actionFailureMessage('Save', { status: 401 })).toContain('sign in again');
  expect(actionFailureMessage('Save', { status: 429 })).toContain('Too many requests');
  expect(actionFailureMessage('Save', { code: '23514' })).toContain('was not accepted');
  expect(
    actionFailureMessage('Purchase', { code: 'P0001', message: 'insufficient_sparks' }),
  ).toContain('Sparks balance is too low');
});
