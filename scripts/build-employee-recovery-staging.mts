// Local preparation only; the captured runtime remains the retaining rollback.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { reserveOutput } from './build-admin-staging.mts';
import { employeeBundleSections } from './build-employee-moderation-staging.mts';

const root = resolve(import.meta.dirname, '..');
const entry = 'supabase/functions/employee-portal-v2/index.ts';
const prefix = 'infra/portal-identity/';
const added = [
  'employee-recovery-contracts.mts',
  'employee-moderation-recovery.mts',
  'employee-recovery-application.mts',
];
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const normalize = (value: string) =>
  ts
    .createPrinter({ removeComments: true })
    .printFile(ts.createSourceFile('module.ts', value, ts.ScriptTarget.ESNext, true))
    .trim();

// Exact expressions, not permission to replace entire authentication/runtime modules.
export const recoveryPackageEdits = new Map([
  [
    prefix + 'employee-http.mts',
    [
      'input?.name === "portal_platform_health_summary_v1" ||',
      'input?.name === "portal_platform_health_summary_v1" || input?.name === "employee_moderation_recovery_v1" && record(input.args) && input.args.action === "read" ||',
    ],
  ],
  [
    prefix + 'restricted-sql.mts',
    ['[employeeModerationSql]: 7,', '[employeeModerationSql]: 7,\n[employeeRecoverySql]: 11,'],
  ],
  [
    prefix + 'employee-runtime.mts',
    [
      'createEmployeeResources(adapter, {',
      'createEmployeeResources(withEmployeeRecovery(adapter, execute, policy), {',
    ],
  ],
  [
    entry,
    [
      'moderationWorkflowEnabled: true,',
      'moderationWorkflowEnabled: true,\nmoderationRecoveryEnabled: true,',
    ],
  ],
]);
export function assertEmployeeRecoveryScope(before: string, after: string) {
  const old = employeeBundleSections(before),
    next = employeeBundleSections(after);
  for (const name of added) {
    assert.equal(
      old.has(prefix + name),
      false,
      'Recovery already present; capture/review fresh state',
    );
    assert.ok(next.get(prefix + name), 'Missing recovery module');
  }
  for (const [name, body] of old) {
    const edit = recoveryPackageEdits.get(name);
    if (!edit) assert.equal(next.get(name), body, 'Unreviewed module drift: ' + name);
    else {
      const [from, to] = edit as [string, string];
      assert.equal(body.split(from).length, 2, 'Captured expression drift: ' + name);
      assert.equal(
        next.get(name),
        normalize(body.replace(from, () => to)),
        'Unreviewed recovery delta: ' + name,
      );
    }
  }
  for (const name of recoveryPackageEdits.keys())
    assert.ok(old.has(name), 'Missing captured module');
  assert.deepEqual(
    [...next.keys()].filter((name) => !old.has(name)).sort(),
    added.map((name) => prefix + name).sort(),
  );
  assert.match(next.get(entry)!, /https:\/\/ohrcupagdoilkwhecict\.supabase\.co/);
  return [...recoveryPackageEdits.keys(), ...added.map((name) => prefix + name)];
}
export async function buildEmployeeRecoveryStaging(capturedDirectory: string, output: string) {
  const { build } = await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
  const captured = await readFile(join(capturedDirectory, entry), 'utf8');
  const imports = await readFile(
    join(root, 'supabase/functions/employee-portal-v2/deno.json'),
    'utf8',
  );
  assert.deepEqual(
    JSON.parse(
      await readFile(
        join(capturedDirectory, 'supabase/functions/employee-portal-v2/deno.json'),
        'utf8',
      ),
    ),
    JSON.parse(imports),
    'Dependency drift',
  );
  const result = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'esnext',
    external: ['pg', 'ably', 'jose', 'node:*'],
    write: false,
    metafile: true,
    plugins: [
      {
        name: 'staging-recovery-only',
        setup(builder) {
          builder.onLoad(
            { filter: /supabase[\\/]functions[\\/]employee-portal-v2[\\/]index\.ts$/ },
            async (args) => {
              const source = await readFile(args.path, 'utf8'),
                marker = '          ...config,';
              assert.equal(source.split(marker).length, 2);
              return {
                loader: 'ts',
                contents:
                  `if (Deno.env.get('SUPABASE_URL') !== 'https://ohrcupagdoilkwhecict.supabase.co') throw Error('Staging employee bindings rejected');\n` +
                  source.replace(
                    marker,
                    marker +
                      '\n          moderationWorkflowEnabled: true,\n          moderationRecoveryEnabled: true,',
                  ),
              };
            },
          );
        },
      },
    ],
  });
  assert.equal(result.outputFiles.length, 1);
  const code = result.outputFiles[0]!.text;
  const changes = assertEmployeeRecoveryScope(captured, code);
  const target = await reserveOutput(output),
    directory = join(target, 'supabase/functions/employee-portal-v2');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'index.ts'), code, { flag: 'wx' });
  await writeFile(join(directory, 'deno.json'), imports, { flag: 'wx' });
  await writeFile(
    join(target, 'supabase/config.toml'),
    'project_id = "doji-staging-employee-recovery"\n[functions.employee-portal-v2]\nverify_jwt = false\n',
    { flag: 'wx' },
  );
  await writeFile(
    join(target, 'manifest.json'),
    JSON.stringify(
      {
        projectRef: 'ohrcupagdoilkwhecict',
        function: 'employee-portal-v2',
        before: digest(captured),
        after: digest(code),
        changes,
        inputs: Object.keys(result.metafile.inputs).sort(),
        rollback:
          'Stop recovery admission, disable moderation_recovery_settings, retain all intents and receipts. Restore captured runtime only after unresolved intents are reconciled; never retry them with fresh keys.',
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  );
  return target;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.versions.node.split('.')[0], '24');
  assert.equal(
    process.argv.length,
    4,
    'Expected captured Staging directory and new package directory',
  );
  console.log(await buildEmployeeRecoveryStaging(process.argv[2]!, process.argv[3]!));
}
