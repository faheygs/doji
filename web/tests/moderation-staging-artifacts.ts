import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';

const directory = resolve(process.argv[2] ?? 'apps/admin/dist/moderation-staging');
const html = readFileSync(resolve(directory, 'review.html'), 'utf8');
assert.match(html, /name="robots" content="noindex,nofollow"/);
assert.doesNotMatch(html, /DOJI_REACT_ADMIN_CONFIG\s*=/);
const files = readdirSync(resolve(directory, 'assets'));
assert.ok(!files.some((name) => name.endsWith('.map')), 'No published source maps');
const scripts = files.filter((name) => name.endsWith('.js'));
assert.ok(scripts.length > 0);
const sources = scripts.map((name) => readFileSync(resolve(directory, 'assets', name), 'utf8'));
const source = sources.join('\n');
assert.match(source, /admin-staging\.dojipro\.com/);
assert.match(source, /moderationWorkflowEnabled/);
assert.match(source, /staff:workflow:/);
assert.match(source, /employee_access_command_v1/);
assert.match(source, /employee_hr_command_v1/);
assert.match(source, /employee_people_self_v1/);
assert.match(source, /employee_people_page_v1/);
assert.match(source, /staff:access:people/);
assert.match(source, /My work information/);
assert.match(source, /Ready for setup/);
assert.match(source, /staff:access:/);
assert.match(source, /Submission failures and recovery/);
assert.match(source, /Reported app problems/);
assert.match(source, /Requests & sign-ins/);
assert.match(source, /Server request outcomes/);
assert.match(source, /Slow & failed requests/);
assert.match(source, /No traffic is not recovery/);
assert.doesNotMatch(source, /Sign-in, signup, session renewal and avatar-save success\./,
  'The redesigned coverage view must not also ship the unused older coverage screen');
assert.doesNotMatch(source, /Impersonate user|Impersonate User|Develop with staging|\/api\/dev\//);
assert.doesNotMatch(
  source,
  /127\.0\.0\.1:4313|DOJI_ADMIN_DEVELOPMENT_TOKEN|doji_admin_development_4313/,
);
assert.doesNotMatch(
  source,
  /synthetic-password|Initial synthetic report|sb_secret_|service_role_key|supabase\.co\/auth\/v1/,
);
assert.ok(
  !files.some((name) => name.startsWith('ConnectedWorkspace-')),
  'Do not bundle the older workspace beside the redesign',
);
const workspace = files.filter((name) => name.startsWith('DevelopmentWorkspace-'));
assert.equal(workspace.length, 1);
assert.ok(!html.includes(workspace[0]!), 'Review workspace must wait for employee authentication');
const entry = html.match(/src="([^" ]+\.js)"/)?.[1];
assert.ok(entry);
const initial = new Set([
  entry,
  ...Array.from(html.matchAll(/rel="modulepreload"[^>]*href="([^" ]+\.js)"/g), (m) => m[1]!),
]);
const initialBytes = [...initial].reduce((sum, asset) => {
  const name = asset.split('/').at(-1)!;
  assert.ok(files.includes(name));
  return sum + gzipSync(readFileSync(resolve(directory, 'assets', name))).length;
}, 0);
const commands = scripts.filter(name => name.startsWith('employee-commands-'));
assert.equal(commands.length, 1, 'Small employee adapters share one authenticated chunk');
assert.ok(![...initial].some(asset => asset.endsWith(commands[0]!)),
  'Employee command implementations must not enter the sign-in graph');
assert.ok(scripts.some(name => name.startsWith('PlatformHealthEvidence-')),
  'Health investigation remains a separate deferred view');
const initialSource = [...initial]
  .map((asset) => readFileSync(resolve(directory, 'assets', asset.split('/').at(-1)!), 'utf8'))
  .join('\n');
assert.doesNotMatch(
  initialSource,
  /Failure & recovery history|First failure|Slow & failed requests/,
  'Investigation must remain deferred until the workspace needs it',
);
const bytes = sources.reduce((sum, value) => sum + gzipSync(value).length, 0);
// Preserve the existing authenticated-admin sign-in and whole-application caps.
assert.ok(initialBytes <= 180 * 1024, 'Sign-in exceeds the existing 180 KiB budget');
assert.ok(bytes <= 509 * 1024, 'Workspace exceeds the existing 509 KiB budget');
console.log(
  `Staging redesign: ${(initialBytes / 1024).toFixed(1)} KiB sign-in; ${(bytes / 1024).toFixed(1)} KiB total. No Dev transport, fixtures, maps or embedded credentials.`,
);
execFileSync(
  process.execPath,
  [resolve(import.meta.dirname, 'connected-initialization.ts'), directory, 'review'],
  {
    stdio: 'inherit',
    timeout: 15000,
  },
);
