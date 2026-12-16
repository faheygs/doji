import test from 'node:test';
import assert from 'node:assert/strict';
import { assertEmployeeModerationScope } from './build-employee-moderation-staging.mts';
import { guardModerationInstall } from './employee-moderation-install.mts';
const entry = '// supabase/functions/employee-portal-v2/index.ts\nconst entry = true;\n';
const old = entry + '// infra/portal-identity/employee-http.mts\nfunction auth(){return true;}\n';
const added = '// infra/portal-identity/employee-moderation-contracts.mts\nconst bridge = "fixed";\n';

test('installation guards retain dollar quoting and rollback rehearsal never commits', () => {
  const guard = "do $$begin perform 1;end$$;";
  const sql = 'begin;\nselect $$body$$;\ncommit;';
  assert.equal(guardModerationInstall(sql, guard), `begin;\n${guard}\nselect $$body$$;\n${guard}\ncommit;`);
  assert.equal(guardModerationInstall(sql, guard, true), `begin;\n${guard}\nselect $$body$$;\n${guard}\nrollback;`);
  assert.throws(() => guardModerationInstall('select 1;', guard));
  assert.throws(() => guardModerationInstall(sql + sql, guard));
});
test('runtime package permits only the bounded moderation modules', () => {
  assert.deepEqual(assertEmployeeModerationScope(old, old + added), ['infra/portal-identity/employee-moderation-contracts.mts']);
});
test('runtime package rejects authentication drift and missing modules', () => {
  assert.throws(() => assertEmployeeModerationScope(old, old.replace('return true', 'return false') + added), /drift/);
  assert.throws(() => assertEmployeeModerationScope(old, entry + added), /drift/);
  assert.throws(() => assertEmployeeModerationScope(old, old));
});
test('formatting changes do not hide or create semantic differences', () => {
  assert.doesNotThrow(() => assertEmployeeModerationScope(old, old.replace('return true;', 'return   true;') + added));
  assert.throws(() => assertEmployeeModerationScope(old, old.replace('return true;', 'return true; malicious();') + added), /drift/);
});
