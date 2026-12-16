// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { developmentRequest, developmentTransport } from './development-transport';
import { localAdminOrigin, localStagingFlags, localEmployeeStagingFlags } from './transport';

afterEach(() => vi.unstubAllGlobals());
it('enables installed recovery only for employee login, not the persona gateway', () => {
  expect(localEmployeeStagingFlags.moderationRecoveryEnabled).toBe(true);
  expect(localStagingFlags).not.toHaveProperty('moderationRecoveryEnabled');
});
it('routes the new overview only through the authenticated local read transport', async () => {
  const f = fixture();
  await expect(
    f.transport.request('/moderation/overview-v2', {
      method: 'POST',
      body: { p_queue: 'moderation' },
    }),
  ).rejects.toMatchObject({ status: 401 });
  await f.transport.session();
  await f.transport.request('/moderation/overview-v2', {
    method: 'POST',
    body: { p_queue: 'moderation' },
  });
  expect(f.requests).toEqual([
    { name: 'admin_moderation_overview_v2', args: { p_queue: 'moderation' } },
  ]);
  await expect(f.transport.request('/moderation/overview-v2')).rejects.toThrow('Invalid portal request');
});
it('uses named Doji history only for suggestion reads, never announcement reads', async () => {
  const f = fixture();
  const id = '99450000-0000-4000-8000-000000000002';
  await f.transport.session();
  await f.transport.request(`/portal/admin/editorial-item?kind=suggestions&id=${id}`);
  await f.transport.request(`/portal/admin/editorial-item?kind=announcements&id=${id}`);
  expect(f.requests).toEqual([
    { name: 'get_admin_idea_review_v1', args: { p_kind: 'suggestions', p_id: id } },
    { name: 'get_admin_editorial_item_v1', args: { p_kind: 'announcements', p_id: id } },
  ]);
});
it('uses the installed Staging conversation read without exposing requester authority', async () => {
  const f = fixture();
  await f.transport.session();
  await f.transport.request('/safety/case', { method: 'POST', body: { p_id: 'synthetic' } });
  expect(f.requests).toEqual([
    { name: 'get_admin_safety_conversation_v1', args: { p_id: 'synthetic' } },
  ]);
});
it('uses cached health in local staging without enabling health broadcasts', async () => {
  expect(localStagingFlags.healthSnapshotEnabled).toBe(true);
  expect(localStagingFlags.healthEventsEnabled).toBe(false);
  const f = fixture();
  await f.transport.session();
  await f.transport.request('/portal/admin/platform-health-summary');
  expect(f.requests).toEqual([{ name: 'portal_platform_health_summary_v1', args: {} }]);
});
function fixture() {
  vi.stubGlobal('location', { origin: localAdminOrigin });
  vi.stubGlobal('navigator', { locks: { request: vi.fn(async (_name, run) => run()) } });
  const requests: { name: string; args: Record<string, unknown> }[] = [];
  const upstream = vi.fn(async (_url: string, options: RequestInit) => {
    expect(options.credentials).toBe('same-origin');
    expect(options.headers).toMatchObject({ 'x-doji-csrf': 'synthetic' });
    if (options.method === 'GET')
      return Response.json({
        signedIn: true,
        assurance: 'staging_development',
        operator: { user_id: 'synthetic' },
      });
    const body = JSON.parse(String(options.body));
    requests.push(body);
    return Response.json(
      body.name === 'portal_sign_evidence_v1'
        ? { signedUrl: 'https://staging.invalid/signed', expiresIn: 300 }
        : { keyName: 'eVKl2g.synthetic' },
    );
  });
  vi.stubGlobal('fetch', upstream);
  const invalidated = vi.fn();
  const transport = developmentTransport('synthetic')({
    independentEmployeeIdentity: true,
    onAccessInvalidated: invalidated,
  });
  return { transport, requests, upstream, invalidated };
}
it('signs media and requests realtime only after a fresh local persona session', async () => {
  const f = fixture();
  await expect(f.transport.signEvidence('avatars', 'a.jpg')).rejects.toMatchObject({ status: 401 });
  expect(f.upstream).not.toHaveBeenCalled();
  await f.transport.session();
  expect(await f.transport.signEvidence('avatars', 'a.jpg')).toBe('https://staging.invalid/signed');
  expect(await f.transport.signEvidence('', '')).toBeNull();
  await f.transport.request('/staff-workflow/channels', { method: 'POST' });
  await expect(f.transport.request('/portal/admin/realtime-token')).resolves.toEqual({
    keyName: 'eVKl2g.synthetic',
  });
  expect(f.requests).toEqual([
    { name: 'portal_sign_evidence_v1', args: { bucket: 'avatars', path: 'a.jpg' } },
    { name: 'get_admin_staff_event_channels_v1', args: {} },
    { name: 'portal_realtime_token_v1', args: {} },
  ]);
});
it('waits for the shared browser lock before authorization and dispatch, without replay', async () => {
  const f = fixture();
  let enter!: () => Promise<unknown>;
  let finish!: (value: unknown) => void;
  vi.stubGlobal('navigator', {
    locks: {
      request: vi.fn((_name, run) => {
        enter = run;
        return new Promise((resolve) => {
          finish = resolve;
        });
      }),
    },
  });
  const authorize = vi.fn();
  const pending = developmentRequest('session', 'synthetic', undefined, authorize);
  await vi.waitFor(() => expect(enter).toBeTypeOf('function'));
  expect(authorize).not.toHaveBeenCalled();
  expect(f.upstream).not.toHaveBeenCalled();
  finish(await enter());
  await pending;
  expect(authorize).toHaveBeenCalledTimes(1);
  expect(f.upstream).toHaveBeenCalledTimes(1);
});
it('fails closed without browser coordination instead of dispatching competing requests', async () => {
  const f = fixture();
  vi.stubGlobal('navigator', {});
  await expect(developmentRequest('session', 'synthetic')).rejects.toThrow('Web Locks');
  expect(f.upstream).not.toHaveBeenCalled();
});
it('uses conversation-aware reads for both direct work queues', async () => {
  const f = fixture();
  await f.transport.session();
  const body = { p_kind: 'report', p_limit: 20 };
  await f.transport.request('/staff-workflow/inbox', { method: 'POST', body });
  await f.transport.request('/staff-workflow/personal', { method: 'POST', body });
  expect(f.requests).toEqual([
    { name: 'get_admin_staff_work_page_conversation_v1', args: body },
    { name: 'get_admin_personal_work_page_conversation_v1', args: body },
  ]);
});
it('uses the bounded all-status submitted-Doji route only for suggestions', async () => {
  const f = fixture();
  await f.transport.session();
  await f.transport.request(
    '/portal/admin/editorial-page?kind=suggestions&limit=20&filter=approved',
  );
  expect(f.requests).toEqual([
    {
      name: 'get_admin_idea_queue_v1',
      args: {
        p_kind: 'suggestions',
        p_limit: 20,
        p_before_at: null,
        p_before_id: null,
        p_filter: 'approved',
      },
    },
  ]);
});
it('does not release late media after persona lock or retry a denied resource', async () => {
  const f = fixture();
  await f.transport.session();
  let release!: (response: Response) => void;
  f.upstream.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const pending = expect(f.transport.signEvidence('avatars', 'a.jpg')).rejects.toMatchObject({
    status: 401,
  });
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  f.transport.clearSession({ revoke: false });
  release(Response.json({ signedUrl: 'https://staging.invalid/stale' }));
  await pending;
  await f.transport.session();
  f.upstream.mockResolvedValueOnce(Response.json({ message: 'Revoked' }, { status: 401 }));
  await expect(f.transport.request('/portal/admin/realtime-token')).rejects.toMatchObject({
    status: 401,
  });
  expect(f.invalidated).toHaveBeenCalledTimes(1);
  expect(f.transport.hasSession()).toBe(false);
  expect(f.upstream).toHaveBeenCalledTimes(4);
});
it('rejects malformed resource responses without converting them to missing evidence', async () => {
  const f = fixture();
  await f.transport.session();
  f.upstream.mockResolvedValueOnce(Response.json({}));
  await expect(f.transport.signEvidence('avatars', 'a.jpg')).rejects.toMatchObject({ status: 503 });
  expect(f.transport.hasSession()).toBe(true);
});
it('serializes Dev panel reads with transport reads without replaying either request', async () => {
  const f = fixture();
  await f.transport.session();
  let release!: (response: Response) => void;
  f.upstream.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const panel = developmentRequest('rpc', 'synthetic', {
    name: 'admin_report_conversation_v1',
    args: {},
  });
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  const health = f.transport.request('/portal/admin/platform-health-summary');
  await Promise.resolve();
  expect(f.upstream).toHaveBeenCalledTimes(2);
  release(Response.json({ items: [] }));
  await Promise.all([panel, health]);
  expect(f.upstream).toHaveBeenCalledTimes(3);
  expect(f.requests).toEqual([{ name: 'portal_platform_health_summary_v1', args: {} }]);
});
it('checks queued authorization before dispatch and continues after a failed request', async () => {
  const f = fixture();
  f.upstream.mockRejectedValueOnce(Error('Unavailable'));
  const failed = developmentRequest('personas', 'synthetic').catch((error) => error);
  const blocked = developmentRequest('rpc', 'synthetic', {}, () => {
    throw Error('Session changed');
  });
  await expect(blocked).rejects.toThrow('Session changed');
  expect(await failed).toBeInstanceOf(Error);
  expect(f.upstream).toHaveBeenCalledTimes(1);
  await developmentRequest('personas', 'synthetic');
  expect(f.upstream).toHaveBeenCalledTimes(2);
});
