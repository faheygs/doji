import { expect, it, vi } from 'vitest';
import { createEmployeeSession } from './employee-session';
import { assertEmployeeRead } from './employee-read-policy';
import { hrRecord, readHrPage, readHrRecord, validHrDraft, type HrDraft } from './employee-hr';
import { hrEmployee, hrFixture, hrInput } from '../../../tests/hr-fixture';
import { teamActor, teamKey } from '../../../tests/team-fixture';
const signal = () => new AbortController().signal;

it('rejects invalid details, self-reporting, invalid dates and incomplete ready records', () => {
  expect(validHrDraft(hrInput)).toBe(true);
  expect(validHrDraft({ ...hrInput, data: { ...hrInput.data, managerId: teamActor } })).toBe(false);
  expect(validHrDraft({ ...hrInput, expectedRevision: -1 })).toBe(false);
  const draft: HrDraft = { kind: 'onboarding', target: teamKey, expectedRevision: 0,
    data: { team: '', title: '', managerId: null, name: 'Synthetic hire', email: '', ownerId: teamActor, startDate: null, timezone: 'UTC', status: 'preparing' } };
  expect(validHrDraft(draft)).toBe(true);
  for (const patch of [{ name: '' }, { email: 'invalid' }, { timezone: 'wrong' }, { startDate: '2027-02-30' }, { status: 'ready' }])
    expect(validHrDraft({ ...draft, data: { ...draft.data, ...patch } } as HrDraft)).toBe(false);
  expect(validHrDraft({ ...draft, data: { ...draft.data, status: 'ready', email: 'hire@example.test', team: 'Support', title: 'Reviewer', managerId: teamActor, startDate: '2027-02-01' } })).toBe(true);
});
it('validates projections and separates read routes from writes', async () => {
  expect(hrRecord(hrEmployee, 'employee')).toEqual(hrEmployee);
  for (const patch of [{ revision: -1 }, { id: 'wrong' }, { managerId: 'wrong' }, { status: 'ready' }])
    expect(() => hrRecord({ ...hrEmployee, ...patch }, 'employee')).toThrow();
  expect(() => assertEmployeeRead('/hr/page', true)).not.toThrow();
  expect(() => assertEmployeeRead('/hr/command', true)).toThrow();
  const f = await hrFixture();
  expect((await readHrPage(f.controller, { kind: 'employee' }, signal())).items).toEqual([hrEmployee]);
  expect(await readHrRecord(f.controller, 'employee', teamActor, signal())).toEqual(hrEmployee);
  await expect(readHrRecord(f.controller, 'employee', teamKey, signal())).rejects.toThrow('verified');
  await f.controller.signOut();
});
it('saves one atomic command, rejects unverified receipts and revoked permission', async () => {
  const f = await hrFixture();
  await expect(f.controller.hrCommand(hrInput, signal())).resolves.toEqual({ recorded: true });
  expect(f.state.writes).toEqual([hrInput]);
  f.state.receiptInvalid = true;
  await expect(f.controller.hrCommand(hrInput, signal())).rejects.toThrow('confirmed');
  f.state.permitted = false; await f.controller.restore();
  await expect(f.controller.hrCommand(hrInput, signal())).rejects.toThrow();
  expect(f.state.writes).toHaveLength(2);
  await f.controller.signOut();
});
it('keeps HR commands excluded from the production entry and off by default', async () => {
  const disabled = createEmployeeSession({ independentEmployeeIdentity: true }, { origin: 'https://admin-staging.dojipro.com' });
  expect(disabled.employeeHrEnabled).toBe(false);
  await expect(disabled.hrCommand(hrInput, signal())).rejects.toThrow('unavailable');
  vi.stubEnv('MODE', 'connected');
  try {
    const production = createEmployeeSession({ independentEmployeeIdentity: true, employeeHrEnabled: true }, { origin: 'https://admin.dojipro.com' });
    expect(production.employeeHrEnabled).toBe(false);
    await expect(production.hrCommand(hrInput, signal())).rejects.toThrow('unavailable');
  } finally { vi.unstubAllEnvs(); }
});
