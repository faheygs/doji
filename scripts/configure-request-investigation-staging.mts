// Explicit monitoring gate only; reuses the existing Worker-scoped read token.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const [mode] = process.argv.slice(2);
assert.equal(process.argv.length, 3); assert.ok(['enable', 'disable', 'configure'].includes(mode!));
const ref = 'ohrcupagdoilkwhecict', name = mode === 'configure' ? 'STAGING_REQUEST_INVESTIGATION_READ_TOKEN' : 'REQUEST_INVESTIGATION_ENABLED';
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
function cli(args: string[]) {
  try { return execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', ...args, '--project-ref', ref],
    { encoding: 'utf8', timeout: 45000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e6 }); }
  catch { throw Error('Staging configuration unconfirmed; inspect before retrying. Provider details suppressed.'); }
}
function settings() {
  const values = JSON.parse(cli(['secrets', 'list', '-o', 'json'])) as { name: string; value: string }[];
  assert.ok(Array.isArray(values)); return new Map(values.map(v => [v.name, v.value]));
}
const before = settings();
assert.equal(before.get('DOJI_ENVIRONMENT'), digest('staging'));
assert.equal(before.get('EMPLOYEE_HEALTH_SNAPSHOT_ENABLED'), digest('true'));
assert.equal(before.get('EMPLOYEE_HEALTH_SNAPSHOT_ENVIRONMENT'), digest('staging'));
assert.equal(before.get('EMPLOYEE_HEALTH_EVENTS_ENABLED'), digest('false'));
assert.ok(before.has('STAGING_GATEWAY_HEALTH_READ_TOKEN'));
const value = mode === 'configure' ? readFileSync(0, 'utf8').trim() : mode === 'enable' ? 'true' : 'false';
if (mode === 'configure') {
  assert.ok(value.length > 10 && value.length < 512 && !/\s/.test(value));
  assert.equal(digest(value), before.get('STAGING_GATEWAY_HEALTH_READ_TOKEN'), 'Reuse only the existing Worker-scoped grant');
}
cli(['secrets', 'set', `${name}=${value}`]);
const after = settings(); assert.equal(after.get(name), digest(value));
before.delete(name); after.delete(name); assert.deepEqual(after, before, 'Unrelated Staging configuration changed');
console.log(`Verified Staging investigation ${mode}; all unrelated settings unchanged.`);
