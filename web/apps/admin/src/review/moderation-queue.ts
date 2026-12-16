import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { record, uuid } from '../../../../../website/admin-portal/workflow-contracts.mts';
import { recordReference } from '../../../../../website/admin-portal/record-reference.mts';

export const queueFields = [
  'reference',
  'subject',
  'status',
  'owner_name',
  'priority',
  'at',
] as const;
export type QueueField = (typeof queueFields)[number];
export type ModerationCursor = { value: string; id: string } | null;
export type QueueQuery = {
  kind: 'report' | 'appeal' | 'external_intake';
  queue: 'moderation' | 'restricted_safety';
  state: 'open' | 'completed' | 'information_needed';
  owner: 'all' | 'mine' | 'unassigned';
  size: number;
  sort: QueueField;
  direction: 'asc' | 'desc';
  filter: { field: QueueField; operator: string; value: string } | null;
  cursor: ModerationCursor;
};
export type ModerationQueueRow = {
  kind: QueueQuery['kind'];
  id: string;
  reference?: string;
  subject: string;
  status: 'pending' | 'in_progress' | 'information_needed' | 'completed';
  assigned_to: string | null;
  owner_name: string;
  priority: 'low' | 'normal' | 'high' | 'critical';
  at: string;
  due_at: string | null;
  closed: boolean;
};
const date = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));
export function validModerationCursor(value: unknown): value is Exclude<ModerationCursor, null> {
  return (
    record(value) && typeof value.value === 'string' && value.value.length <= 500 && uuid(value.id)
  );
}
export function moderationQueue(value: unknown, query: QueueQuery, actor: string) {
  const invalid = () => Error('Moderation queue response could not be verified.');
  if (
    !record(value) ||
    value.scope !== 'moderation_queue_v2' ||
    value.queue !== query.queue ||
    value.kind !== query.kind ||
    !Array.isArray(value.items) ||
    value.items.length > query.size
  )
    throw invalid();
  const items = value.items.map((row): ModerationQueueRow => {
    if (
      !record(row) ||
      row.kind !== query.kind ||
      !uuid(row.id) ||
      typeof row.subject !== 'string' ||
      row.subject.length > 200 ||
      !['pending', 'in_progress', 'information_needed', 'completed'].includes(String(row.status)) ||
      !date(row.at) ||
      (row.due_at !== null && !date(row.due_at)) ||
      (row.assigned_to !== null && !uuid(row.assigned_to)) ||
      typeof row.owner_name !== 'string' ||
      !['low', 'normal', 'high', 'critical'].includes(String(row.priority)) ||
      row.closed !== (query.state === 'completed') ||
      (row.status === 'completed') !== row.closed ||
      (query.state === 'information_needed' && row.status !== 'information_needed') ||
      (query.owner === 'mine' && row.assigned_to !== actor) ||
      (query.owner === 'unassigned' && row.assigned_to !== null)
    )
      throw invalid();
    recordReference(row.reference, query.kind);
    return {
      kind: query.kind,
      id: row.id,
      ...(typeof row.reference === 'string' ? { reference: row.reference } : {}),
      subject: row.subject,
      status: row.status as ModerationQueueRow['status'],
      assigned_to: row.assigned_to,
      owner_name: row.owner_name,
      priority: row.priority as ModerationQueueRow['priority'],
      at: row.at,
      due_at: row.due_at,
      closed: row.closed,
    };
  });
  if (new Set(items.map((row) => row.id)).size !== items.length) throw invalid();
  const cursor = value.next_cursor;
  if (
    cursor !== null &&
    (!validModerationCursor(cursor) ||
      cursor.id !== items.at(-1)?.id ||
      items.length !== query.size)
  )
    throw invalid();
  return { items, next_cursor: cursor as ModerationCursor };
}
export function readModerationQueue(
  controller: EmployeeSessionController,
  query: QueueQuery,
  signal: AbortSignal,
) {
  const actor = controller.getSnapshot().operator;
  if (!actor || (query.queue === 'restricted_safety' && !actor.capabilities.legal_read))
    return Promise.reject(Error('Queue permission required.'));
  return controller.read(
    'moderation_read',
    '/moderation/queue-v2',
    { p_query: query },
    (value) => moderationQueue(value, query, actor.user_id),
    signal,
  );
}
