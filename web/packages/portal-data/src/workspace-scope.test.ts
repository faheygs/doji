import { expect, it } from 'vitest';
import { assertWorkspaceRead, workspaceKinds } from './workspace-scope';
it('validates the requested workspace before projecting a page', () => {
  for (const workspace of ['moderation', 'business'] as const) {
    const value = {
      workspace,
      authorized_queues: workspaceKinds[workspace],
      items: workspaceKinds[workspace].map((kind) => ({ kind })),
    };
    expect(() => assertWorkspaceRead(value, workspace)).not.toThrow();
    expect(() => assertWorkspaceRead({ ...value, workspace: 'other' }, workspace)).toThrow();
    expect(() =>
      assertWorkspaceRead(
        {
          ...value,
          items: [{ kind: workspace === 'moderation' ? 'business_application' : 'suggestion' }],
        },
        workspace,
      ),
    ).toThrow();
    expect(() =>
      assertWorkspaceRead({ ...value, authorized_queues: ['all'] }, workspace),
    ).toThrow();
  }
});
it('does not silently accept legacy global data as a workspace-scoped result', () => {
  expect(() => assertWorkspaceRead({ items: [], authorized_queues: [] }, 'moderation')).toThrow();
  expect(() => assertWorkspaceRead({ items: [], authorized_queues: [] })).not.toThrow();
});
