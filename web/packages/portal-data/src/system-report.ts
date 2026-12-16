import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';
import { commentContentObservation } from './comment-content-observation';

const invalid = () => Error('System report evidence could not be verified.');
const timestamp = (value: unknown): string => {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw invalid();
  return value;
};
const body = (value: unknown): string | null => {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > 2000) throw invalid();
  return value;
};
/** Only the authorized server projection identifies a system case, never missing identity. */
export function systemReport(value: Record<string, unknown>) {
  if (value.system_observation === undefined && value.report_source === undefined) return null;
  const observation = value.system_observation;
  if (
    value.report_source === 'system_flagged' &&
    value.report_source_contract === 1 &&
    value.reporter == null &&
    record(observation) &&
    observation.rule === 'comment_content_rule'
  ) {
    const content = commentContentObservation(observation);
    return { postId: content.postId, totalEpisodes: 0, episodes: [], content };
  }
  if (
    value.report_source !== 'system_flagged' ||
    value.report_source_contract !== 1 ||
    value.reporter != null ||
    !record(observation) ||
    observation.rule !== 'comment_rate_rule' ||
    !uuid(observation.post_id) ||
    !Number.isSafeInteger(observation.total_episodes) ||
    Number(observation.total_episodes) < 1 ||
    !Array.isArray(observation.episodes) ||
    observation.episodes.length < 1 ||
    observation.episodes.length > 20 ||
    observation.episodes.length > Number(observation.total_episodes)
  )
    throw invalid();
  const episodes = observation.episodes.map((episode) => {
    if (
      !record(episode) ||
      !uuid(episode.id) ||
      !['duplicate', 'flood'].includes(String(episode.reason)) ||
      !record(episode.evidence) ||
      !Array.isArray(episode.evidence.recentComments) ||
      episode.evidence.recentComments.length > 5 ||
      (episode.evidence.replyTarget !== null && !uuid(episode.evidence.replyTarget))
    )
      throw invalid();
    const attemptedBody = body(episode.evidence.attemptedBody);
    if (attemptedBody === null) throw invalid();
    return {
      id: episode.id,
      reason: String(episode.reason),
      startedAt: timestamp(episode.started_at),
      pauseUntil: timestamp(episode.pause_until),
      attemptedBody,
      replyTarget: episode.evidence.replyTarget as string | null,
      comments: episode.evidence.recentComments.map((comment) => {
        if (
          !record(comment) ||
          !uuid(comment.comment_id) ||
          (comment.reply_target_id !== null && !uuid(comment.reply_target_id))
        )
          throw invalid();
        return {
          id: comment.comment_id,
          createdAt: timestamp(comment.created_at),
          body: body(comment.body),
        };
      }),
    };
  });
  if (new Set(episodes.map((episode) => episode.id)).size !== episodes.length) throw invalid();
  return {
    content: null,
    postId: observation.post_id,
    totalEpisodes: Number(observation.total_episodes),
    episodes,
  };
}
