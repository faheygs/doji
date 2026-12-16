import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertEmployeeRecoveryScope,
  recoveryPackageEdits,
} from './build-employee-recovery-staging.mts';

const fragments = [...recoveryPackageEdits].map(([name, [before, after]]) => {
  const expression = name.endsWith('employee-http.mts')
    ? `if (${before} false) touch();`
    : name.endsWith('restricted-sql.mts')
      ? `const sql = {${before}};`
      : name.endsWith('employee-runtime.mts')
        ? `const app = ${before}});`
        : `const config = {${before}}; const origin = "https://ohrcupagdoilkwhecict.supabase.co";`;
  return { name, before: expression, after: expression.replace(before!, after!) };
});
const unchanged = '// infra/portal-identity/employee-session-store.mts\nconst session = true;\n';
const old = fragments.map((row) => `// ${row.name}\n${row.before}\n`).join('') + unchanged;
const added = [
  'employee-recovery-contracts',
  'employee-moderation-recovery',
  'employee-recovery-application',
]
  .map((name, index) => `// infra/portal-identity/${name}.mts\nconst recovery${index} = true;\n`)
  .join('');
const candidate =
  fragments.map((row) => `// ${row.name}\n${row.after}\n`).join('') + unchanged + added;

test('recovery package accepts only exact bounded changes plus the three recovery modules', () => {
  assert.equal(assertEmployeeRecoveryScope(old, candidate).length, 7);
});
test('recovery package rejects unrelated authentication, SQL, runtime and origin drift', () => {
  for (const [from, to] of [
    ['touch();', 'revoke();'],
    ['const session = true;', 'const session = false;'],
    ['[employeeRecoverySql]: 11,', '[employeeRecoverySql]: 12,'],
    [
      'withEmployeeRecovery(adapter, execute, policy)',
      'withEmployeeRecovery(adapter, execute, {})',
    ],
    ['https://ohrcupagdoilkwhecict.supabase.co', 'https://production.invalid'],
  ])
    assert.throws(() => assertEmployeeRecoveryScope(old, candidate.replace(from!, to!)));
});
test('recovery package refuses replay, missing modules and unexpected additions', () => {
  assert.throws(() => assertEmployeeRecoveryScope(candidate, candidate));
  assert.throws(() => assertEmployeeRecoveryScope(old, candidate.replace(unchanged, '')));
  assert.throws(() => assertEmployeeRecoveryScope(old, candidate.replace(added, '')));
  assert.throws(() =>
    assertEmployeeRecoveryScope(old, candidate + '// infra/new.mts\nconst extra=true;'),
  );
});
