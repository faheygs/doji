import { expect, it } from 'vitest';
import { systemReport } from './system-report';
import { reportId } from '../../../tests/moderation-fixture';

export const systemObservationFixture = () => ({
  report_source_contract: 1,
  report_source: 'system_flagged',
  reporter: null,
  system_observation: {
    rule: 'comment_rate_rule',
    post_id: reportId,
    total_episodes: 1,
    episodes: [
      {
        id: reportId,
        reason: 'duplicate',
        started_at: '2026-12-08T12:00:00Z',
        pause_until: '2026-12-08T12:05:00Z',
        evidence: {
          attemptedBody: 'Synthetic repeated text',
          replyTarget: null,
          recentComments: [
            {
              comment_id: reportId,
              created_at: '2026-12-08T11:59:00Z',
              reply_target_id: null,
              body: 'Synthetic accepted text',
            },
          ],
        },
      },
    ],
  },
});
it('does not infer system origin from a missing reporter', () => {
  expect(systemReport({ reporter: null })).toBeNull();
});
it('retains bounded evidence including an attempt that never posted', () => {
  const result = systemReport(systemObservationFixture());
  expect(result?.episodes[0]?.attemptedBody).toBe('Synthetic repeated text');
  expect(result?.episodes[0]?.comments[0]?.body).toBe('Synthetic accepted text');
});
it('rejects partial, conflicting, excessive or malformed system evidence', () => {
  const fixture = systemObservationFixture();
  for (const change of [
    { report_source_contract: 2 },
    { reporter: { id: reportId } },
    { report_source: 'guessed' },
    { system_observation: null },
    { system_observation: { ...fixture.system_observation, total_episodes: 0 } },
    {
      system_observation: {
        ...fixture.system_observation,
        episodes: Array(21).fill(fixture.system_observation.episodes[0]),
      },
    },
    {
      system_observation: {
        ...fixture.system_observation,
        episodes: [{ ...fixture.system_observation.episodes[0], started_at: 'invalid' }],
      },
    },
  ])
    expect(() => systemReport({ ...fixture, ...change })).toThrow('could not be verified');
});
