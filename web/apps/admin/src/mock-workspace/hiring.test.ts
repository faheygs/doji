import { describe, expect, it } from 'vitest';
import { blankHire, createHire, hireError, hireReadiness, initialWorkflow } from './hiring';

describe('mock accepted-hire lifecycle', () => {
  const draft = { ...blankHire, name: 'Jamie Park', username: ' Jamie.Park ', accepted: true };
  it('creates one preparing employee and linked owned HR record without requiring complete setup', () => {
    const initial = initialWorkflow();
    const next = createHire(initial, draft);
    expect(initial.employees).toHaveLength(7);
    expect(next.employees).toHaveLength(8);
    expect(next.employees.at(-1)).toMatchObject({
      username: 'jamie.park',
      access: 'No access',
      status: 'Preparing',
    });
    expect(next.hires['jamie.park']).toMatchObject({
      recordId: 'HR-032',
      setup: { completed: 0, started: false },
    });
    expect(next.records.at(-1)).toMatchObject({ id: 'HR-032', owner: 'Gavin Fahey', area: 'HR' });
    expect(hireReadiness(next.employees.at(-1)!, next.hires['jamie.park']!)).toBe(false);
  });
  it('rejects duplicate usernames across existing employees, regardless of casing', () => {
    const initial = initialWorkflow();
    expect(hireError(initial, { ...draft, username: ' JORDAN.LEE ' })).toContain('already belongs');
    const next = createHire(initial, draft);
    expect(() => createHire(next, draft)).toThrow('already belongs');
    expect(next.employees).toHaveLength(8);
  });
  it('requires accepted offer and a valid manager, access package and HR owner', () => {
    const initial = initialWorkflow();
    expect(hireError(initial, { ...draft, accepted: false })).toContain('accepted');
    expect(hireError(initial, { ...draft, managerUsername: 'avery.stone' })).toContain(
      'active employee',
    );
    expect(hireError(initial, { ...draft, access: 'Super admin' })).toContain('access package');
    expect(hireError(initial, { ...draft, owner: 'Jordan Lee' })).toContain('HR owner');
    expect(hireError(initial, { ...draft, personalEmail: 'not-an-email' })).toContain(
      'valid personal email',
    );
  });
  it('keeps setup state separate and creates distinct readable record IDs', () => {
    const one = createHire(initialWorkflow(), draft);
    const two = createHire(one, { ...draft, name: 'River Park', username: 'river.park' });
    expect(two.hires['river.park']!.recordId).toBe('HR-033');
    expect(two.hires['river.park']!.setup).not.toBe(two.hires['jamie.park']!.setup);
    const avery = two.employees.find((e) => e.username === 'avery.stone')!;
    expect(
      hireReadiness(avery, {
        ...two.hires['avery.stone']!,
        setup: { ...two.hires['avery.stone']!.setup, prepared: true },
      }),
    ).toBe(true);
  });
});
