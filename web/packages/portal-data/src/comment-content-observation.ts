import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';

export const contentRuleLabels = {
  direct_threat: 'Possible direct threat',
  identity_attack: 'Possible identity-based attack',
  sustained_personal_attack: 'Possible sustained personal attack',
  repeated_personal_attack: 'Repeated personal attacks',
} as const;
export function commentContentObservation(value: Record<string, unknown>) {
  const invalid = () => Error('System report evidence could not be verified.');
  const text = (input: unknown) => {
    if (typeof input !== 'string' || !input.length || input.length > 2000) throw invalid();
    return input;
  };
  const timestamp = (input: unknown) => {
    if (typeof input !== 'string' || !Number.isFinite(Date.parse(input))) throw invalid();
    return input;
  };
  if (
    value.version !== 1 ||
    value.rule !== 'comment_content_rule' ||
    !uuid(value.post_id) ||
    (value.comment_id !== null && !uuid(value.comment_id)) ||
    (value.reply_target_id !== null && !uuid(value.reply_target_id)) ||
    typeof value.finding !== 'string' ||
    !Object.hasOwn(contentRuleLabels, value.finding) ||
    !['standard', 'urgent'].includes(String(value.priority)) ||
    !Array.isArray(value.matches) ||
    !value.matches.length ||
    value.matches.length > 200 ||
    !Array.isArray(value.context) ||
    value.context.length > 5
  )
    throw invalid();
  const rule = value.finding as keyof typeof contentRuleLabels;
  const urgent = rule === 'direct_threat' || rule === 'identity_attack';
  if (value.priority !== (urgent ? 'urgent' : 'standard')) throw invalid();
  return {
    version: 1 as const,
    rule,
    label: contentRuleLabels[rule],
    priority: value.priority as 'standard' | 'urgent',
    postId: value.post_id,
    commentId: value.comment_id as string | null,
    replyTargetId: value.reply_target_id as string | null,
    createdAt: timestamp(value.created_at),
    body: text(value.body),
    matches: value.matches.map(text),
    context: value.context.map((item) => {
      if (!record(item) || !uuid(item.comment_id)) throw invalid();
      return { id: item.comment_id, createdAt: timestamp(item.created_at), body: text(item.body) };
    }),
  };
}
