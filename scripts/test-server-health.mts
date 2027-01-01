import test from 'node:test';
import assert from 'node:assert/strict';
import { captureServerHealth } from '../supabase/functions/operational-health/server-health.ts';
import { isServerHealthRequest, projectServerHealth, serverHealthSql, serverHealthUrl } from '../supabase/functions/_shared/server-health-contract.ts';
import { stagingFetch } from '../supabase/functions/_shared/staging-egress.ts';
const at = Date.parse('2026-12-31T22:50:00Z');
const config = { enabled: 'true', snapshotEnabled: 'true', environment: 'staging', supabaseUrl: 'https://ohrcupagdoilkwhecict.supabase.co', token: 'synthetic-read-token' };
const sample = { result: [{ lane: 'sign_in', outcome: 'rejected', count: 1, last_at: '2026-12-31T22:48:00.000', member_email: 'must-not-leak' }] };
const unexpected: typeof fetch = async () => { throw Error('Unexpected external request'); };
test('fixed provider query and safe projection preserve UTC, categories and observation window', () => {
  const url = serverHealthUrl(at);
  assert.equal(url.searchParams.get('sql'), serverHealthSql);
  const result = projectServerHealth(sample, at);
  assert.equal(result.rows[0]?.last_at, '2026-12-31T22:48:00.000Z');
  assert.ok(!JSON.stringify(result).includes('must-not-leak'));
  for (const change of [{ lane: 'private' }, { count: -1 }, { count: 0 }, { count: 1.1 }, { outcome: 'healthy' }, { last_at: '2026-12-31T22:30:00Z' }, { last_at: '2027-01-01T00:00:00Z' }])
    assert.throws(() => projectServerHealth({ result: [{ ...sample.result[0], ...change }] }, at));
  for (const value of [null, {}, { result: [], error: 'query failed' }, { result: Array(26).fill(sample.result[0]) }, { result: [sample.result[0], sample.result[0]] }])
    assert.throws(() => projectServerHealth(value, at));
  assert.deepEqual(projectServerHealth({ result: [] }, at).rows, []);
});
test('exact Staging egress rejects changed query, credentials, window and project', async () => {
  const request = new Request(serverHealthUrl(at), { headers: { authorization: 'Bearer synthetic-read-token' } });
  assert.equal(isServerHealthRequest(request, config.token, at), true);
  for (const url of [request.url.replace('ohrcupagdoilkwhecict', 'other-project'), request.url + '&extra=true', request.url.replace('select', 'delete')])
    assert.equal(isServerHealthRequest(new Request(url, request), config.token, at), false);
  assert.equal(isServerHealthRequest(request, 'wrong', at), false);
  assert.equal(isServerHealthRequest(request, config.token, at + 180000), false);
  const sent: Request[] = [];
  const send = stagingFetch({ projectUrl: config.supabaseUrl, orchestratorUrl: 'https://doji-orchestrator-staging.faheygs.workers.dev', ablyKey: 'eVKl2g.synthetic', healthLogsToken: config.token }, async input => { sent.push(input as Request); return Response.json({ result: [] }); });
  const fresh = new Request(serverHealthUrl(Date.now()), { headers: request.headers });
  await send(fresh);
  assert.equal(sent[0]?.redirect, 'error');
  await assert.rejects(send(new Request('https://api.supabase.com/v1/projects/other/analytics/endpoints/logs', fresh)));
});
test('collector is default-off and fails closed on mixed environment without I/O', async () => {
  assert.match(serverHealthUrl(Date.now()).searchParams.get('sql')!, /lowerUTF8\(log_attributes\['msg'\]\) = 'request completed'/);
  for (const patch of [{ enabled: 'false' }, { environment: 'production' }, { snapshotEnabled: 'false' }, { supabaseUrl: 'https://other.supabase.co' }])
    assert.equal(await captureServerHealth({ ...config, ...patch }, () => { throw Error('Unexpected write'); }, unexpected), false);
});
test('successful provider response stores only projected aggregates once', async () => {
  let reads = 0, writes = 0;
  assert.equal(await captureServerHealth(config, args => {
    writes++; assert.equal(args.p_project_ref, 'ohrcupagdoilkwhecict');
    assert.deepEqual(args.p_observation, projectServerHealth(sample, at)); return Promise.resolve({ data: true });
  }, async (_input, init) => { reads++; assert.equal(init?.redirect, 'error'); return Response.json(sample); }, () => at), true);
  assert.equal(reads, 1); assert.equal(writes, 1);
});
test('access denial, query error, malformed and unavailable providers stay unknown with safe reasons', async () => {
  for (const [status, reason] of [[401, 'access_denied'], [403, 'access_denied'], [429, 'rate_limited'], [500, 'provider_error'], [200, 'invalid_response']] as const) {
    let count = 0;
    assert.equal(await captureServerHealth(config, args => { count++; assert.equal(args.p_observation.status, 'unavailable'); assert.equal(args.p_observation.failure, reason); assert.ok(!JSON.stringify(args).includes('secret')); return Promise.resolve({ data: true }); }, async () => Response.json({ error: 'secret' }, { status }), () => at), true);
    assert.equal(count, 1);
  }
  assert.equal(await captureServerHealth(config, args => { assert.equal(args.p_observation.failure, 'network'); return Promise.resolve({ data: true }); }, unexpected, () => at), true);
  assert.equal(await captureServerHealth({ ...config, token: undefined }, args => { assert.equal(args.p_observation.failure, 'configuration'); return Promise.resolve({ data: true }); }, unexpected, () => at), true);
});
test('header/body timeout is bounded and late reads cannot record success', async () => {
  for (const phase of ['headers', 'body']) {
    let stores = 0;
    const upstream: typeof fetch = phase === 'headers' ? () => new Promise(() => {}) : async () => new Response(new ReadableStream({ start() {} }));
    const started = Date.now();
    assert.equal(await captureServerHealth(config, args => { stores++; assert.equal(args.p_observation.failure, 'timeout'); assert.equal(args.p_observation.phase, phase); return Promise.resolve({ data: true }); }, upstream), true);
    assert.ok(Date.now() - started < 6500); assert.equal(stores, 1);
  }
});
test('storage failure and timeout never replay a write', async () => {
  const upstream: typeof fetch = async () => Response.json({ result: [] });
  for (const store of [() => Promise.reject(Error('private')), () => Promise.resolve({ error: 'private' }), () => new Promise<never>(() => {})])
    assert.equal(await captureServerHealth(config, store, upstream), false);
});
