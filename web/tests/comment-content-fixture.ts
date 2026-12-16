import { reportId } from './moderation-fixture';

export const contentObservationFixture = () => ({
  report_source_contract: 1,
  report_source: 'system_flagged',
  reporter: null,
  system_observation: {
    rule: 'comment_content_rule',
    version: 1,
    finding: 'direct_threat',
    priority: 'urgent',
    post_id: reportId,
    comment_id: reportId,
    reply_target_id: null,
    created_at: '2026-12-08T12:00:00Z',
    body: 'I will hurt you',
    matches: ['i will hurt you'],
    context: [],
  },
});
