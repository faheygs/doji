import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmployeeSession, type EmployeeSessionController } from './employee-session';

const id = '10000000-0000-4000-8000-000000000001';
const controllers: EmployeeSessionController[] = [];
afterEach(async () => {
  await Promise.all(controllers.splice(0).map((controller) => controller.signOut()));
});
async function setup(options: {
  enabled?: boolean;
  capabilities?: Record<string, boolean>;
  response?: () => Promise<Response>;
} = {}) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const client = createEmployeeSession(
    { independentEmployeeIdentity: true, moderationWorkflowEnabled: options.enabled ?? true },
    {
      origin: 'https://admin-staging.dojipro.com',
      upstream: async (url, init) => {
        if (url.endsWith('/api/session')) return Response.json({
          signedIn: true, assurance: 'aal2', csrf: 'c'.repeat(43),
          operator: { user_id: id, capabilities: options.capabilities ?? {
            moderation_read: true, moderation_write: true,
          } },
        });
        if (url.endsWith('/auth/logout')) return Response.json({ signedIn: false });
        calls.push(JSON.parse(String(init?.body)));
        return options.response ? options.response() : Response.json({ saved: true });
      },
    },
  );
  controllers.push(client);
  await client.restore();
  return { client, calls };
}
const request = () => ({ name: 'admin_request_report_information_v1', args: {
  p_report_id: id, p_request_id: id, p_question: 'Synthetic request.', p_follow_up: null,
} });
describe('authenticated moderation workflow transport', () => {
  it('sends one named operation through the existing employee session', async () => {
    const { client, calls } = await setup();
    const sent = vi.fn();
    expect(await client.moderationWorkflow(request(), sent)).toEqual({ saved: true });
    expect(sent).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([request()]);
  });
  it('copies the payload before handoff and never silently retries a lost response', async () => {
    const { client, calls } = await setup({ response: async () => { throw Error('Connection lost'); } });
    const input = request();
    await expect(client.moderationWorkflow(input, () => {
      input.args.p_question = 'Changed after dispatch';
    })).rejects.toThrow();
    expect(calls).toEqual([request()]);
  });
  it('rejects member operations, disabled routes and insufficient permissions before networking', async () => {
    for (const options of [{ enabled: false }, { capabilities: { moderation_read: true } },
      { capabilities: { operations_read: true } }]) {
      const { client, calls } = await setup(options);
      const sent = vi.fn();
      await expect(client.moderationWorkflow(request(), sent)).rejects.toThrow();
      expect(calls).toEqual([]);
      expect(sent).not.toHaveBeenCalled();
    }
    const { client, calls } = await setup();
    await expect(client.moderationWorkflow({ name: 'member_reply_report_information_v1', args: {} }))
      .rejects.toThrow('Unsupported');
    expect(calls).toEqual([]);
  });
  it('allows authorized reads without write permission and operations-only suggestion reads', async () => {
    const { client, calls } = await setup({ capabilities: { moderation_read: true } });
    await client.moderationWorkflow({ name: 'admin_report_conversation_v1', args: { p_report_id: id } });
    expect(calls).toHaveLength(1);
    const editorial = await setup({ capabilities: { operations_read: true } });
    await editorial.client.moderationWorkflow({ name: 'get_admin_idea_review_v1', args: {
      p_kind: 'suggestions', p_id: id,
    } });
    expect(editorial.calls).toHaveLength(1);
  });
  it('fences the command when the session changes at handoff', async () => {
    const { client, calls } = await setup();
    await expect(client.moderationWorkflow(request(), () => { void client.signOut(); }))
      .rejects.toThrow('permission');
    expect(calls).toEqual([]);
  });
  it('does not install a late response after employee sign-out', async () => {
    let finish: ((value: Response) => void) | undefined;
    const { client, calls } = await setup({ response: () => new Promise((resolve) => { finish = resolve; }) });
    const result = client.moderationWorkflow(request());
    const rejected = expect(result).rejects.toThrow();
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    const signedOut = client.signOut();
    finish!(Response.json({ saved: true }));
    await rejected;
    await signedOut;
    expect(client.getSnapshot().phase).toBe('signed-out');
  });
});
