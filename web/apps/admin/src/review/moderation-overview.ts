import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { record, uuid } from '../../../../../website/admin-portal/workflow-contracts.mts';
import { recordReference } from '../../../../../website/admin-portal/record-reference.mts';

type Counts = { total: number; mine: number; unassigned: number };
type Urgent = {
  kind: 'report' | 'external_intake';
  id: string;
  reference?: string;
  due_at: string;
};
export type ModerationOverview = {
  counts: Record<'report' | 'appeal' | 'external_intake', Counts>;
  ideas: { total: number; mine: number } | null;
  urgent_count: number;
  urgent: Urgent[];
  as_of: string;
};
const count = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;
const date = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value));
const invalid = () => Error('Moderation overview could not be verified.');
export function moderationOverview(value: unknown): ModerationOverview {
  if (
    !record(value) ||
    value.scope !== 'moderation_overview_v2' ||
    value.queue !== 'moderation' ||
    !record(value.counts) ||
    !date(value.as_of) ||
    !count(value.urgent_count) ||
    !Array.isArray(value.urgent) ||
    value.urgent.length > 5 ||
    value.urgent.length > value.urgent_count
  )
    throw invalid();
  const counts = {} as ModerationOverview['counts'];
  if (
    Object.keys(value.counts).some((key) => !['report', 'appeal', 'external_intake'].includes(key))
  )
    throw invalid();
  for (const kind of ['report', 'appeal', 'external_intake'] as const) {
    const item = value.counts[kind] ?? { total: 0, mine: 0, unassigned: 0 };
    if (
      !record(item) ||
      !count(item.total) ||
      !count(item.mine) ||
      !count(item.unassigned) ||
      item.mine + item.unassigned > item.total
    )
      throw invalid();
    counts[kind] = { total: item.total, mine: item.mine, unassigned: item.unassigned };
  }
  let ideas: ModerationOverview['ideas'] = null;
  if (value.ideas !== null) {
    if (
      !record(value.ideas) ||
      !count(value.ideas.total) ||
      !count(value.ideas.mine) ||
      value.ideas.mine > value.ideas.total
    )
      throw invalid();
    ideas = { total: value.ideas.total, mine: value.ideas.mine };
  }
  const urgent = value.urgent.map((item): Urgent => {
    if (
      !record(item) ||
      !['report', 'external_intake'].includes(String(item.kind)) ||
      !uuid(item.id) ||
      !date(item.due_at) ||
      item.assigned_to !== null ||
      item.closed !== false
    )
      throw invalid();
    const kind = item.kind as Urgent['kind'];
    recordReference(item.reference, kind);
    return {
      kind,
      id: item.id,
      due_at: item.due_at,
      ...(typeof item.reference === 'string' ? { reference: item.reference } : {}),
    };
  });
  if (new Set(urgent.map((item) => item.kind + item.id)).size !== urgent.length) throw invalid();
  return { counts, ideas, urgent_count: value.urgent_count, urgent, as_of: value.as_of };
}
export function readModerationOverview(controller: EmployeeSessionController, signal: AbortSignal) {
  return controller.read(
    'moderation_read',
    '/moderation/overview-v2',
    { p_queue: 'moderation' },
    moderationOverview,
    signal,
  );
}
