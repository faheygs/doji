import { expect, it } from 'vitest';
import type { PortalSession } from '@doji/portal-data';
import { clearHrDraft, hrDraft, newHrId, retainHrDraft, type HrEdit } from './hrDrafts';
const session = (): PortalSession => ({ realm: 'employee', subject: 'synthetic', epoch: crypto.randomUUID() });
it('retains a new-record ID and immutable edits across navigation, but never across sessions', () => {
  const owner = session(), next = session(), id = newHrId(owner);
  const draft: HrEdit = { revision: 0, data: { name: 'Synthetic hire', email: '', team: 'Support', title: '',
    managerId: null, ownerId: '10000000-0000-4000-8000-000000000001', startDate: null, timezone: 'UTC', status: 'preparing' } };
  retainHrDraft(owner, 'onboarding', id, draft); draft.data.name = 'Mutated';
  expect(newHrId(owner)).toBe(id);
  expect(hrDraft(owner, 'onboarding', id)?.data.name).toBe('Synthetic hire');
  expect(hrDraft(next, 'onboarding', id)).toBeNull();
  clearHrDraft(owner, 'onboarding', id);
  expect(hrDraft(owner, 'onboarding', id)).toBeNull(); expect(newHrId(owner)).not.toBe(id);
});
