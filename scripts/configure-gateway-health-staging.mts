// Explicit Staging collector gate/token maintenance; secret values never enter arguments or output.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [mode] = process.argv.slice(2);
assert.equal(process.argv.length, 3);
assert.ok(['enable', 'disable', 'token'].includes(mode!));
const ref = 'ohrcupagdoilkwhecict', root = resolve(import.meta.dirname, '..');
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
function cli(args: string[]) {
  try {
    return execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', ...args, '--project-ref', ref],
      { cwd: root, encoding: 'utf8', timeout: 45000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1e6 });
  } catch { throw Error('Staging configuration result unconfirmed. Inspect before retrying; provider details suppressed.'); }
}
function settings(): Map<string, string> {
  const values = JSON.parse(cli(['secrets', 'list', '-o', 'json'])) as { name: string; value: string }[];
  assert.ok(Array.isArray(values));
  return new Map(values.map(value => [value.name, value.value]));
}
const before = settings();
assert.equal(before.get('DOJI_ENVIRONMENT'), digest('staging'));
assert.equal(before.get('EMPLOYEE_HEALTH_SNAPSHOT_ENABLED'), digest('true'));
assert.equal(before.get('EMPLOYEE_HEALTH_SNAPSHOT_ENVIRONMENT'), digest('staging'));
assert.equal(before.get('EMPLOYEE_HEALTH_EVENTS_ENABLED'), digest('false'));
let expected: string;
const name = mode === 'token' ? 'STAGING_GATEWAY_HEALTH_READ_TOKEN' : 'GATEWAY_HEALTH_ENABLED';
if (mode === 'token') {
  const token = readFileSync(0, 'utf8').trim();
  assert.ok(/^[A-Za-z0-9_.-]{35,512}$/.test(token), 'Invalid token input');
  const directory = mkdtempSync(join(tmpdir(), 'doji-health-secret-')), path = join(directory, 'secret.env');
  try {
    writeFileSync(path, `${name}=${token}\n`, { flag: 'wx', mode: 0o600 });
    cli(['secrets', 'set', '--env-file', path]);
  } finally { unlinkSync(path); rmdirSync(directory); }
  expected = digest(token);
} else {
  const value = mode === 'enable' ? 'true' : 'false';
  cli(['secrets', 'set', `${name}=${value}`]);
  expected = digest(value);
}
const after = settings();
assert.equal(after.get(name), expected);
before.delete(name); after.delete(name);
assert.deepEqual(after, before, 'Unrelated Staging settings changed');
console.log(`Verified Staging ${mode}; all unrelated settings unchanged. Secret values suppressed.`);
