import test from 'node:test';
import assert from 'node:assert/strict';
import { captureGatewayHealth } from '../supabase/functions/operational-health/gateway-health.ts';
import { gatewayHealthEndpoint, gatewayHealthQuery, isGatewayHealthRequest, projectGatewayLane, type GatewayLane } from '../supabase/functions/_shared/gateway-health-contract.ts';
const config = { enabled: 'true', snapshotEnabled: 'true', environment: 'staging', supabaseUrl: 'https://ohrcupagdoilkwhecict.supabase.co', token: 'synthetic-token' };
function sample(lane: GatewayLane, status = 200) {
  const groups = lane === 'gateway' ? [{ key: '$workers.outcome', value: 'ok' }, { key: '$workers.event.response.status', value: status }]
    : [{ key: 'event', value: 'scale_read' }, { key: 'cache', value: 'hit' }, { key: 'status', value: status }];
  return { success: true, errors: [], result: { calculations: ['count', 'total_ms', 'max_ms'].map((alias, i) => ({ alias,
    aggregates: [{ groups, value: [2, 40, 30][i], interval: 1, sampleInterval: 1, private: 'discard' }] })) } };
}
test('fixed aggregate query, bounded projection and exact egress', async () => {
  for (const lane of ['gateway', 'reads'] as const) {
    const at = Date.now(), query = gatewayHealthQuery(lane, at);
    const request = new Request(gatewayHealthEndpoint, { method: 'POST', headers: { authorization: 'Bearer synthetic-token' }, body: JSON.stringify(query) });
    assert.equal(await isGatewayHealthRequest(request, config.token, at), true);
    assert.equal(await isGatewayHealthRequest(request, 'wrong', at), false);
    assert.equal(await isGatewayHealthRequest(request, config.token, at + 60001), false);
    assert.equal(await isGatewayHealthRequest(new Request(gatewayHealthEndpoint, { method: 'POST', headers: request.headers, body: JSON.stringify({ ...query, limit: 2000 }) }), config.token, at), false);
    const result = projectGatewayLane(sample(lane), lane);
    assert.equal(result.average_ms, 20); assert.equal(result.max_ms, 30); assert.equal(result.errors, 0);
    assert.ok(!JSON.stringify(result).includes('discard'));
    assert.equal(projectGatewayLane(sample(lane, 503), lane).errors, 2);
    assert.equal(projectGatewayLane(sample(lane, 429), lane).throttled, 2);
    assert.equal(projectGatewayLane(sample(lane, 403), lane).rejected, 2);
    for (const raw of [null, {}, { ...sample(lane), success: false }, { ...sample(lane), errors: ['private'] }]) assert.throws(() => projectGatewayLane(raw, lane));
    const sampled = sample(lane); sampled.result.calculations[0]!.aggregates[0]!.sampleInterval = 2;
    assert.throws(() => projectGatewayLane(sampled, lane));
  }
});
test('collector gates, failures and successful recovery never retry', async () => {
  for (const patch of [{ enabled: 'false' }, { environment: 'production' }, { snapshotEnabled: 'false' }, { supabaseUrl: 'https://wrong.supabase.co' }])
    assert.equal(await captureGatewayHealth({ ...config, ...patch }, () => { throw Error('Unexpected write'); }, async () => { throw Error('Unexpected fetch'); }), false);
  for (const [status, failure] of [[403, 'access_denied'], [429, 'rate_limited'], [500, 'provider_error'], [200, 'invalid_response']] as const) {
    let writes = 0;
    assert.equal(await captureGatewayHealth(config, args => { writes++; assert.equal(args.p_observation.failure, failure); return Promise.resolve({ data: true }); }, async () => Response.json({}, { status })), true);
    assert.equal(writes, 1);
  }
  let reads = 0;
  assert.equal(await captureGatewayHealth(config, args => { assert.equal(args.p_observation.status, 'ready'); return Promise.resolve({ data: true }); }, async (_url, init) => {
    reads++; const query = JSON.parse(String(init?.body)); return Response.json(sample(query.queryId.endsWith('reads') ? 'reads' : 'gateway'));
  }), true);
  assert.equal(reads, 2);
});
test('bounded timeout and failed storage remain unavailable without retries', async () => {
  let writes = 0;
  assert.equal(await captureGatewayHealth(config, args => { writes++; assert.equal(args.p_observation.failure, 'timeout'); return Promise.resolve({ data: true }); }, () => new Promise(() => {})), true);
  assert.equal(writes, 1);
  assert.equal(await captureGatewayHealth({ ...config, token: undefined }, () => Promise.reject(Error('Private'))), false);
});
