import { record, uuid } from '../../../../website/admin-portal/workflow-contracts.mts';

export function safetyReplies(value: unknown) {
  if (value === undefined) return undefined;
  const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
  const date = (v: unknown): v is string => text(v, 80) && Number.isFinite(Date.parse(v));
  if (!Array.isArray(value) || value.length > 30) throw Error('Invalid requester conversation.');
  const entries = value.map((entry) => {
    if (
      !record(entry) ||
      !uuid(entry.id) ||
      !text(entry.body, 3000) ||
      !date(entry.at) ||
      !text(entry.question, 2000) ||
      !date(entry.requested_at) ||
      !text(entry.requested_by, 160)
    )
      throw Error('Invalid requester response.');
    return {
      id: entry.id,
      body: entry.body,
      at: entry.at,
      question: entry.question,
      requestedAt: entry.requested_at,
      requestedBy: entry.requested_by,
    };
  });
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length)
    throw Error('Duplicate response.');
  return entries;
}
