import test from 'node:test';
import assert from 'node:assert/strict';
import { captureRequestInvestigation } from '../supabase/functions/operational-health/request-investigation.ts';
import { investigationQuery, isInvestigationRequest, projectInvestigation, mergeInvestigation, commandOperations, type RequestQuery } from '../supabase/functions/_shared/request-investigation-contract.ts';
import { gatewayHealthEndpoint } from '../supabase/functions/_shared/gateway-health-contract.ts';
import { AUTHENTICATED_COMMAND_NAMES } from '../contracts/authenticatedCommands.ts';
import { stagingFetch } from '../supabase/functions/_shared/staging-egress.ts';
const config = { enabled: 'true', snapshotEnabled: 'true', environment: 'staging', supabaseUrl: 'https://ohrcupagdoilkwhecict.supabase.co', token: 'synthetic' };
function sample(kind: RequestQuery, status = 200, duration = 50) {
  const groups: Record<string, unknown> = kind.startsWith('read') ? { route: 'feed', event: kind === 'read_failures' ? 'scale_read_error' : 'scale_read', status, phase: 'origin_fetch' }
    : { rpcName: 'update_own_profile', outcome: kind === 'command_failures' ? 'upstream_transport_error' : status === 200 ? 'committed' : 'rejected', status, wakeOutcome: status === 200 ? 'accepted' : 'not_required' };
  return { success: true, errors: [], result: { calculations: investigationQuery(kind, 0).parameters.calculations.map(c => ({ alias: c.alias,
    aggregates: [{ groups: investigationQuery(kind, 0).parameters.groupBys.map(g => ({ key: g.value, value: groups[g.value] })),
      value: c.alias === 'count' ? 1 : c.alias.endsWith('max_ms') && c.alias !== 'max_ms' ? 10 : duration, sampleInterval: 1, interval: 1 }] })) } };
}
test('fixed scope and projection distinguish failure, rejection, rate limit, slow and successful requests', async () => {
  assert.deepEqual(commandOperations, [...AUTHENTICATED_COMMAND_NAMES]);
  for (const kind of ['reads', 'commands'] as const) {
    const at = Date.now(), query = investigationQuery(kind, at);
    const request = new Request(gatewayHealthEndpoint, { method: 'POST', headers: { authorization: 'Bearer synthetic' }, body: JSON.stringify(query) });
    assert.equal(await isInvestigationRequest(request, config.token, at), true);
    assert.equal(await isInvestigationRequest(request, 'wrong', at), false);
    assert.equal(await isInvestigationRequest(request, config.token, at + 60001), false);
    assert.equal(await isInvestigationRequest(new Request(gatewayHealthEndpoint, { method: 'POST', headers: request.headers, body: JSON.stringify({ ...query, limit: 200 }) }), config.token, at), false);
    for (const [status, metric] of [[200, 'successes'], [403, 'rejected'], [429, 'throttled'], [503, 'errors']] as const) {
      const result = projectInvestigation(sample(kind, status), kind)[0]!;
      assert.equal(result[metric], 1); assert.equal(result.count, 1);
      assert.equal(result.stages.length, status >= 500 || status === 429 ? 1 : 0);
    }
    assert.equal(projectInvestigation(sample(kind, 200, 1600), kind)[0]!.max_ms, 1600);
    for (const malformed of [null, {}, { ...sample(kind), success: false }, { ...sample(kind), errors: ['private'] }])
      assert.throws(() => projectInvestigation(malformed, kind));
    for (const mutation of ['sampling', 'overflow', 'missing', 'duplicate', 'operation', 'timing'] as const) {
      const fixture = sample(kind), calc = fixture.result.calculations[0]!, entry = calc.aggregates[0]!;
      if (mutation === 'sampling') entry.sampleInterval = 2;
      if (mutation === 'overflow') calc.aggregates = Array(33).fill(entry);
      if (mutation === 'missing') fixture.result.calculations.pop();
      if (mutation === 'duplicate') calc.aggregates.push(entry);
      if (mutation === 'operation') entry.groups[0]!.value = 'private-member-name';
      if (mutation === 'timing') fixture.result.calculations[2]!.aggregates[0]!.value = 999;
      assert.throws(() => projectInvestigation(fixture, kind), mutation);
    }
  }
  const combined = mergeInvestigation([projectInvestigation(sample('reads'), 'reads')[0]!, projectInvestigation(sample('read_failures', 503, 6000), 'read_failures')[0]!]);
  assert.equal(combined[0]!.count, 2); assert.equal(combined[0]!.successes, 1); assert.equal(combined[0]!.errors, 1);
  assert.equal(projectInvestigation(sample('command_failures', 504, 12000), 'command_failures')[0]!.errors, 1);
});
test('packaged egress admits only the four exact investigation aggregates', async () => {
  let requests = 0;
  const connections = { projectUrl: config.supabaseUrl, orchestratorUrl: 'https://doji-orchestrator-staging.faheygs.workers.dev',
    ablyKey: 'eVKl2g.synthetic', requestInvestigationToken: config.token, gatewayHealthToken: config.token };
  const upstream: typeof fetch = async (input) => { requests++; assert.equal(new Request(input).redirect, 'error'); return Response.json({}); };
  const guarded = stagingFetch(connections, upstream);
  for (const kind of ['reads', 'read_failures', 'commands', 'command_failures'] as const) {
    const init = { method: 'POST', headers: { authorization: 'Bearer synthetic' }, body: JSON.stringify(investigationQuery(kind, Date.now())) };
    await guarded(gatewayHealthEndpoint, init);
    await assert.rejects(stagingFetch({ ...connections, requestInvestigationToken: undefined }, upstream)(gatewayHealthEndpoint, init));
    await assert.rejects(guarded(gatewayHealthEndpoint, { ...init, body: init.body.replace('doji-orchestrator-staging', 'doji-orchestrator') }));
  }
  assert.equal(requests, 4);
});
test('collector is gated, bounded, cancels bodies and never retries writes', async () => {
  for (const patch of [{ enabled: 'false' }, { environment: 'production' }, { snapshotEnabled: 'false' }, { supabaseUrl: 'https://wrong.test' }])
    assert.equal(await captureRequestInvestigation({ ...config, ...patch }, () => { throw Error('Unexpected write'); }, async () => { throw Error('Unexpected request'); }), false);
  for (const [status, failure] of [[403, 'access_denied'], [429, 'rate_limited'], [500, 'provider_error'], [200, 'invalid_response']] as const) {
    let writes = 0;
    await captureRequestInvestigation(config, args => { writes++; assert.equal(args.p_observation.failure, failure); return Promise.resolve({ data: true }); }, async () => Response.json({}, { status }));
    assert.equal(writes, 1);
  }
  let reads = 0;
  assert.equal(await captureRequestInvestigation(config, args => { assert.equal(args.p_observation.status, 'ready'); return Promise.resolve({ data: true }); }, async (_url, init) => {
    reads++; return Response.json(sample(JSON.parse(String(init?.body)).queryId.replace('doji-staging-investigation-', '')));
  }), true); assert.equal(reads, 4);
  let canceled = 0;
  await captureRequestInvestigation(config, args => { assert.equal(args.p_observation.failure, 'timeout'); return Promise.resolve({ data: true }); }, async () =>
    new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{')); }, cancel() { canceled++; } })));
  assert.equal(canceled, 4);
  assert.equal(await captureRequestInvestigation({ ...config, token: undefined }, () => Promise.reject(Error('private'))), false);
});
