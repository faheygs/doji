import test from 'node:test';
import assert from 'node:assert/strict';
import { assertEmployeeModerationScope } from './build-employee-moderation-staging.mts';
import { guardModerationInstall } from './employee-moderation-install.mts';
import { employeeIdeaQueueState } from './employee-idea-queue-state.mts';
import { assertEmployeeAccessScope } from './build-employee-access-staging.mts';
const entry = '// supabase/functions/employee-portal-v2/index.ts\nconst entry = true;\n';
const old = entry + '// infra/portal-identity/employee-http.mts\nfunction auth(){return true;}\n';
const added =
  '// infra/portal-identity/employee-moderation-contracts.mts\nconst bridge = "fixed";\n';

test('access package permits only access modules and rejects auth drift or repeated install', () => {
  const access = '// infra/portal-identity/employee-access-contracts.mts\nconst access = true;\n';
  assert.deepEqual(assertEmployeeAccessScope(old, old + access), [
    'infra/portal-identity/employee-access-contracts.mts',
  ]);
  assert.throws(() => assertEmployeeAccessScope(old, old.replace('return true', 'return false') + access), /drift/);
  assert.throws(() => assertEmployeeAccessScope(old, entry + access), /drift/);
  assert.throws(() => assertEmployeeAccessScope(old + access, old + access), /Unexpected access installation state/);
  assert.throws(() => assertEmployeeAccessScope(old, old));
});

test('access directory upgrade requires an existing installation and changes only its contract', () => {
  const access = '// infra/portal-identity/employee-access-contracts.mts\nconst version = 1;\n';
  const updated = access.replace('version = 1', 'version = 2');
  assert.deepEqual(assertEmployeeAccessScope(old + access, old + updated, true), [
    'infra/portal-identity/employee-access-contracts.mts',
  ]);
  assert.throws(() => assertEmployeeAccessScope(old, old + updated, true), /Unexpected access installation state/);
  assert.throws(() => assertEmployeeAccessScope(old + access, old + access, true), /unchanged/);
  assert.throws(() => assertEmployeeAccessScope(old + access, old.replace('return true', 'return false') + updated, true), /drift/);
});

test('idea queue projection pins the captured dispatcher and retains an exact inverse', () => {
  const original =
    'CREATE OR REPLACE FUNCTION portal_identity_private.employee_rpc_v1()\nbegin\n end case;\nend;';
  const candidate = employeeIdeaQueueState(original);
  assert.ok(candidate.updated.includes("o.kind='suggestion'"));
  assert.ok(candidate.updated.includes("jsonb_array_length(result->'items')>50"));
  assert.ok(candidate.validate.endsWith('rollback;'));
  assert.ok(candidate.rollback.includes(original));
  assert.ok(candidate.rollback.includes(candidate.installedHash));
  assert.throws(() => employeeIdeaQueueState('unrecognized'));
  assert.throws(() => employeeIdeaQueueState(original.replace(' end case;', '')));
  assert.throws(() => employeeIdeaQueueState(candidate.updated));
});

test('installation guards retain dollar quoting and rollback rehearsal never commits', () => {
  const guard = 'do $$begin perform 1;end$$;';
  const sql = 'begin;\nselect $$body$$;\ncommit;';
  assert.equal(
    guardModerationInstall(sql, guard),
    `begin;\n${guard}\nselect $$body$$;\n${guard}\ncommit;`,
  );
  assert.equal(
    guardModerationInstall(sql, guard, true),
    `begin;\n${guard}\nselect $$body$$;\n${guard}\nrollback;`,
  );
  assert.throws(() => guardModerationInstall('select 1;', guard));
  assert.throws(() => guardModerationInstall(sql + sql, guard));
});
test('runtime package permits only the bounded moderation modules', () => {
  assert.deepEqual(assertEmployeeModerationScope(old, old + added), [
    'infra/portal-identity/employee-moderation-contracts.mts',
  ]);
});
test('runtime package rejects authentication drift and missing modules', () => {
  assert.throws(
    () => assertEmployeeModerationScope(old, old.replace('return true', 'return false') + added),
    /drift/,
  );
  assert.throws(() => assertEmployeeModerationScope(old, entry + added), /drift/);
  assert.throws(() => assertEmployeeModerationScope(old, old));
});
test('formatting changes do not hide or create semantic differences', () => {
  assert.doesNotThrow(() =>
    assertEmployeeModerationScope(old, old.replace('return true;', 'return   true;') + added),
  );
  assert.throws(
    () =>
      assertEmployeeModerationScope(
        old,
        old.replace('return true;', 'return true; malicious();') + added,
      ),
    /drift/,
  );
});
