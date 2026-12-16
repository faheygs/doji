// Local package preparation only. A fresh deployed capture is required for drift checks.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { employeeBundleSections } from './build-employee-moderation-staging.mts';
import { reserveOutput } from './build-admin-staging.mts';

const root = resolve(import.meta.dirname, '..');
const entry = 'supabase/functions/employee-portal-v2/index.ts';
const changed = new Set([
  'infra/portal-identity/employee-access-contracts.mts',
  'infra/portal-identity/employee-resources.mts',
  'infra/portal-identity/employee-application-adapter.mts',
  'infra/portal-identity/restricted-sql.mts',
  'infra/portal-identity/employee-runtime.mts',
  entry,
]);
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export function assertEmployeeAccessScope(before: string, after: string, directoryUpgrade = false) {
  const old = employeeBundleSections(before), next = employeeBundleSections(after);
  const differences = [...new Set([...old.keys(), ...next.keys()])]
    .filter((name) => old.get(name) !== next.get(name));
  const unrelated = differences.filter((name) => directoryUpgrade ? name !== 'infra/portal-identity/employee-access-contracts.mts' : !changed.has(name));
  assert.deepEqual(unrelated, [], 'Unreviewed employee runtime drift; do not release unrelated modules');
  assert.ok(next.has('infra/portal-identity/employee-access-contracts.mts'));
  assert.equal(old.has('infra/portal-identity/employee-access-contracts.mts'), directoryUpgrade, 'Unexpected access installation state; capture and review state');
  assert.ok(differences.length > 0, 'Access package is unchanged; do not reinstall');
  return differences;
}
export async function buildEmployeeAccessStaging(capturedDirectory: string, output: string, directoryUpgrade = false) {
  const { build } = await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
  const captured = await readFile(join(capturedDirectory, entry), 'utf8');
  const imports = await readFile(join(root, 'supabase/functions/employee-portal-v2/deno.json'), 'utf8');
  assert.deepEqual(JSON.parse(await readFile(join(capturedDirectory, 'supabase/functions/employee-portal-v2/deno.json'), 'utf8')), JSON.parse(imports), 'Dependency versions drifted');
  const result = await build({
    absWorkingDir: root, entryPoints: [entry], bundle: true, format: 'esm',
    platform: 'neutral', target: 'esnext', external: ['pg', 'ably', 'jose', 'node:*'],
    write: false, metafile: true,
    plugins: [{ name: 'staging-access-only', setup(builder) {
      builder.onLoad({ filter: /supabase[\\/]functions[\\/]employee-portal-v2[\\/]index\.ts$/ }, async (args) => {
        const source = await readFile(args.path, 'utf8');
        const marker = '          ...config,';
        assert.equal(source.split(marker).length, 2, 'Employee entry changed');
        return { loader: 'ts', contents:
          `if (Deno.env.get('SUPABASE_URL') !== 'https://ohrcupagdoilkwhecict.supabase.co') throw Error('Staging employee bindings rejected');\n` +
          source.replace(marker, marker + '\n          moderationWorkflowEnabled: true,\n          moderationRecoveryEnabled: true,\n          employeeAccessEnabled: true,') };
      });
    } }],
  });
  assert.equal(result.outputFiles.length, 1);
  const code = result.outputFiles[0]!.text;
  const changes = assertEmployeeAccessScope(captured, code, directoryUpgrade);
  const target = await reserveOutput(output);
  const directory = join(target, 'supabase/functions/employee-portal-v2');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'index.ts'), code, { flag: 'wx' });
  await writeFile(join(directory, 'deno.json'), imports, { flag: 'wx' });
  await writeFile(join(target, 'supabase/config.toml'),
    'project_id = "doji-staging-employee-access"\n[functions.employee-portal-v2]\nverify_jwt = false\n', { flag: 'wx' });
  await writeFile(join(target, 'manifest.json'), JSON.stringify({
    projectRef: 'ohrcupagdoilkwhecict', function: 'employee-portal-v2',
    before: digest(captured), after: digest(code), changes,
    inputs: Object.keys(result.metafile.inputs).sort(),
    rollback: 'Disable employee_access_settings; restore the captured runtime. Retain employee access, groups, memberships and audit receipts; reconcile unknown outcomes before new changes.',
  }, null, 2) + '\n', { flag: 'wx' });
  return target;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.versions.node.split('.')[0], '24');
  assert.ok(process.argv.length === 4 || (process.argv.length === 5 && process.argv[4] === '--directory-upgrade'), 'Expected captured Staging directory and new package directory');
  console.log(await buildEmployeeAccessStaging(process.argv[2]!, process.argv[3]!, process.argv[4] === '--directory-upgrade'));
}
