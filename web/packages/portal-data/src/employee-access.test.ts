import { describe, expect, it, vi } from 'vitest';
import { accessSnapshot, validAccessInput, type AccessInput } from './employee-access';
import { createEmployeeSession } from './employee-session';
import { assertEmployeeRead } from './employee-read-policy';
import { teamActor, teamKey, teamFixture } from '../../../tests/team-fixture';
const input: AccessInput = { action: 'replace', target: teamActor, requestId: teamKey,
  expectedVersion: '2026-12-16T10:00:00Z', roles: ['moderator'], reason: 'Synthetic access check' };
const signal = () => new AbortController().signal;
describe('atomic employee access', () => {
  it('keeps the Staging-only command unavailable in the retained connected entry', async () => {
    vi.stubEnv('MODE', 'connected');
    try {
      const client = createEmployeeSession({ independentEmployeeIdentity: true, employeeAccessEnabled: true },
        { origin: 'https://admin.dojipro.com' });
      expect(client.employeeAccessEnabled).toBe(false);
      await expect(client.accessCommand(input, signal())).rejects.toThrow('unavailable');
    } finally { vi.unstubAllEnvs(); }
  });
  it('validates replacement, empty-role removal and membership-only payloads', () => {
    expect(validAccessInput(input)).toBe(true);
    expect(validAccessInput({ ...input, roles: [] })).toBe(true);
    expect(validAccessInput({ ...input, action: 'disable', roles: [] })).toBe(true);
    expect(validAccessInput({ ...input, reason: '' })).toBe(true);
    expect(validAccessInput({ ...input, action: 'disable', roles: [], reason: '' })).toBe(true);
    for (const patch of [{ roles: ['moderator', 'moderator'] }, { action: 'disable' }, { reason: ' ' }, { reason: 'x'.repeat(1001) }, { expectedVersion: 'bad' }, { extra: true }])
      expect(validAccessInput({ ...input, ...patch } as AccessInput)).toBe(false);
    const group: AccessInput = { action: 'create-group', target: teamActor, requestId: teamKey,
      expectedRevision: null, name: 'Test group', members: [teamActor], reason: input.reason };
    expect(validAccessInput(group)).toBe(true);
    expect(validAccessInput({ ...group, members: [teamActor, teamActor] })).toBe(false);
    expect(validAccessInput({ ...group, action: 'replace-members' })).toBe(false);
  });
  it('validates bounded groups and never treats command routes as reads', () => {
    expect(accessSnapshot({ ...teamFixture(), groups: [] }).employees).toHaveLength(1);
    for (const groups of [undefined, [{}], Array(101).fill({})])
      expect(() => accessSnapshot({ ...teamFixture(), groups })).toThrow();
    expect(() => assertEmployeeRead('/administration/access', true)).not.toThrow();
    expect(() => assertEmployeeRead('/administration/command', true)).toThrow();
  });
  it('sends a single replacement, gates disabled configuration and rejects false receipts', async () => {
    const calls: unknown[] = [];
    let result: unknown = { requestId: teamKey, target: teamActor, action: 'replace', replayed: false, after: { roles: ['moderator'] } };
    const controller = createEmployeeSession({ independentEmployeeIdentity: true, employeeAccessEnabled: true }, {
      origin: 'https://admin-staging.dojipro.com', upstream: async (url, init) => {
        if (url.endsWith('/api/session')) return Response.json({ signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43),
          operator: { user_id: teamActor, capabilities: { operator_manage: true } } });
        if (url.endsWith('/auth/logout')) return Response.json({ signedOut: true });
        calls.push(JSON.parse(String(init?.body))); return Response.json(result);
      },
    });
    await controller.restore();
    await expect(controller.accessCommand(input, signal())).resolves.toEqual({ recorded: true });
    expect(calls).toEqual([{ name: 'employee_access_command_v1', args: { p_input: input } }]);
    result = { requestId: 'wrong' };
    await expect(controller.accessCommand(input, signal())).rejects.toThrow('confirmed');
    await controller.signOut();
    await expect(controller.accessCommand(input, signal())).rejects.toThrow();
    expect(calls).toHaveLength(2);
    const disabled = createEmployeeSession({ independentEmployeeIdentity: true }, { origin: 'https://admin-staging.dojipro.com' });
    await expect(disabled.accessCommand(input, signal())).rejects.toThrow('unavailable');
  });
});
