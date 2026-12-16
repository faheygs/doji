// Local package preparation only. A fresh deployed capture is required for drift checks.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { reserveOutput } from './build-admin-staging.mts';

const root = resolve(import.meta.dirname, '..');
const entry = 'supabase/functions/employee-portal-v2/index.ts';
const changed = new Set([
  'infra/portal-identity/employee-moderation-contracts.mts',
  'infra/portal-identity/employee-application-adapter.mts',
  'infra/portal-identity/restricted-sql.mts',
  'infra/portal-identity/employee-runtime.mts',
  entry,
]);
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const normalize = (value: string) => ts.createPrinter({ removeComments: true }).printFile(
  ts.createSourceFile('module.ts', value, ts.ScriptTarget.ESNext, true),
).trim();
export function employeeBundleSections(code: string) {
  const sections = new Map<string, string>();
  let name = '', body = '';
  const save = () => { if (name) sections.set(name, (sections.get(name) ?? '') + body); };
  for (const line of code.replaceAll('\r\n', '\n').split('\n')) {
    const match = /^\/\/ ((?:infra|supabase|contracts)\/.*\.(?:mts|ts))$/.exec(line);
    if (match) { save(); name = match[1]!; body = ''; }
    else body += line + '\n';
  }
  save();
  assert.ok(sections.has(entry), 'Expected a captured employee-only bundle');
  return new Map([...sections].map(([name, body]) => [name, normalize(body)]));
}
export function assertEmployeeModerationScope(before: string, after: string) {
  const old = employeeBundleSections(before), next = employeeBundleSections(after);
  const differences = [...new Set([...old.keys(), ...next.keys()])]
    .filter((name) => old.get(name) !== next.get(name));
  const unrelated = differences.filter((name) => !changed.has(name));
  assert.deepEqual(unrelated, [], 'Unreviewed employee runtime drift; do not release unrelated modules');
  assert.ok(next.has('infra/portal-identity/employee-moderation-contracts.mts'));
  return differences;
}
export async function buildEmployeeModerationStaging(capturedDirectory: string, output: string) {
  const { build } = await import('../infra/doji-orchestrator/node_modules/esbuild/lib/main.js');
  const captured = await readFile(join(capturedDirectory, entry), 'utf8');
  const imports = await readFile(join(root, 'supabase/functions/employee-portal-v2/deno.json'), 'utf8');
  assert.deepEqual(JSON.parse(await readFile(join(capturedDirectory, 'supabase/functions/employee-portal-v2/deno.json'), 'utf8')), JSON.parse(imports), 'Dependency versions drifted');
  const result = await build({
    absWorkingDir: root, entryPoints: [entry], bundle: true, format: 'esm',
    platform: 'neutral', target: 'esnext', external: ['pg', 'ably', 'jose', 'node:*'],
    write: false, metafile: true,
    plugins: [{ name: 'staging-moderation-only', setup(builder) {
      builder.onLoad({ filter: /supabase[\\/]functions[\\/]employee-portal-v2[\\/]index\.ts$/ }, async (args) => {
        const source = await readFile(args.path, 'utf8');
        const marker = '          ...config,';
        assert.equal(source.split(marker).length, 2, 'Employee entry changed');
        return { loader: 'ts', contents:
          `if (Deno.env.get('SUPABASE_URL') !== 'https://ohrcupagdoilkwhecict.supabase.co') throw Error('Staging employee bindings rejected');\n` +
          source.replace(marker, marker + '\n          moderationWorkflowEnabled: true,') };
      });
    } }],
  });
  assert.equal(result.outputFiles.length, 1);
  const code = result.outputFiles[0]!.text;
  const changes = assertEmployeeModerationScope(captured, code);
  const target = await reserveOutput(output);
  const directory = join(target, 'supabase/functions/employee-portal-v2');
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'index.ts'), code, { flag: 'wx' });
  await writeFile(join(directory, 'deno.json'), imports, { flag: 'wx' });
  await writeFile(join(target, 'supabase/config.toml'),
    'project_id = "doji-staging-employee-moderation"\n[functions.employee-portal-v2]\nverify_jwt = false\n', { flag: 'wx' });
  await writeFile(join(target, 'manifest.json'), JSON.stringify({
    projectRef: 'ohrcupagdoilkwhecict', function: 'employee-portal-v2',
    before: digest(captured), after: digest(code), changes,
    inputs: Object.keys(result.metafile.inputs).sort(),
    rollback: 'Disable employee_moderation_settings; restore the captured runtime. Retain records and receipts.',
  }, null, 2) + '\n', { flag: 'wx' });
  return target;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  assert.equal(process.versions.node.split('.')[0], '24');
  assert.equal(process.argv.length, 4, 'Expected captured Staging directory and new package directory');
  console.log(await buildEmployeeModerationStaging(process.argv[2]!, process.argv[3]!));
}
