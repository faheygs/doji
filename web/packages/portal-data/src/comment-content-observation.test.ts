import { expect, it } from 'vitest';
import { systemReport } from './system-report';
import { contentObservationFixture } from '../../../tests/comment-content-fixture';
it('retains the exact body and separate rule reason for authorized review', () => {
  const result = systemReport(contentObservationFixture());
  expect(result?.content?.body).toBe('I will hurt you');
  expect(result?.content?.label).toBe('Possible direct threat');
  expect(result?.episodes).toEqual([]);
});
it('rejects unverifiable content-rule evidence instead of inventing a result', () => {
  const fixture = contentObservationFixture();
  for (const change of [
    { version: 2 },
    { finding: '__proto__' },
    { priority: 'standard' },
    { matches: [] },
    { body: '' },
    { body: 'x'.repeat(2001) },
    { context: [{}] },
    { comment_id: 'invalid' },
    { created_at: 'invalid' },
    { post_id: null },
    { reply_target_id: 'unknown' },
  ])
    expect(() =>
      systemReport({
        ...fixture,
        system_observation: { ...fixture.system_observation, ...change },
      }),
    ).toThrow('could not be verified');
});
