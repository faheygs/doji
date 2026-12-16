import { record, type WorkKind } from '../../../../website/admin-portal/workflow-contracts.mts';
export type WorkWorkspace = 'moderation' | 'business';
export const workspaceKinds: Record<WorkWorkspace, readonly WorkKind[]> = {
  moderation: ['report', 'appeal', 'suggestion', 'external_intake'],
  business: ['business_application', 'business_privacy'],
};
export function assertWorkspaceRead(value: unknown, workspace?: WorkWorkspace) {
  if (!workspace) return;
  const allowed = workspaceKinds[workspace];
  if (
    !record(value) ||
    value.workspace !== workspace ||
    !Array.isArray(value.items) ||
    !Array.isArray(value.authorized_queues) ||
    value.authorized_queues.some((kind) => !allowed.includes(kind as WorkKind)) ||
    value.items.some((row) => !record(row) || !allowed.includes(row.kind as WorkKind))
  )
    throw Error('Workspace scope could not be verified.');
}
