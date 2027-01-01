import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const directory = process.argv[2]
  ? pathToFileURL(resolve(process.argv[2]) + sep)
  : new URL('../apps/admin/dist/connected/', import.meta.url);
const html = readFileSync(new URL('connected.html', directory), 'utf8');
const localAsset = (path: string) =>
  new URL(path.replace(/^\/react-admin\/[\w-]+\//, ''), directory);
assert.match(html, /name="robots" content="noindex,nofollow"/);
assert.doesNotMatch(html, /DOJI_REACT_ADMIN_CONFIG\s*=/);
const assets = new URL('assets/', directory);
const files = readdirSync(assets);
assert.ok(
  !files.some((file) => file.endsWith('.map')),
  'Do not publish source maps in the candidate',
);
const scripts = files.filter((file) => file.endsWith('.js'));
assert.ok(scripts.length > 0);
const source = scripts.map((file) => readFileSync(new URL(file, assets), 'utf8')).join('\n');
assert.ok(!scripts.some(file => file.startsWith('employee-access-') || file.startsWith('employee-private-access-')),
  'Staging-only Access commands and private hints must not ship in the retained connected entry');
assert.ok(!source.includes('staff:access:'), 'Do not bundle Staging access subscriptions in the retained entry');
assert.doesNotMatch(source, /employee_people_(?:page|record|self)_v1|Employee directory is not enabled/,
  'Staging employee directory routes stay outside the retained entry');
assert.ok(!scripts.some(file => file.startsWith('employee-hr-') || file.startsWith('HrWorkspace-')),
  'The retained entry must not import the deferred Staging HR implementation');
assert.doesNotMatch(source, /Ready for setup|New onboarding record|Onboarding record could not be verified/,
  'Do not bundle Staging HR commands or screens in the retained production entry');
assert.ok(!source.includes('protected for review') && !source.includes('Invalid bounded count'),
  'Do not bundle Staging progress panels or their parser in the retained entry');
assert.doesNotMatch(source, /Reward receipt missing|Invalid completion evidence|Failure & recovery history/,
  'Do not bundle Staging investigation panels or their parser in the retained entry');
assert.doesNotMatch(source, /Slow & failed requests|Incomplete stages|Invalid history identity/,
  'Request investigation stays outside the retained production entry');
assert.doesNotMatch(source, /Submission failures and recovery|No recovery reported|elapsedMs,journey,observedAt,offline,outcome,phase,sequence/,
  'Do not bundle the Staging submission investigation panel or parser in the retained entry');
assert.match(source, /https:\/\/admin\.dojipro\.com/);
assert.match(source, /staff:workflow:/);
assert.doesNotMatch(
  source,
  /synthetic-password|Initial synthetic report|Example: app issues need review/,
);
assert.doesNotMatch(source, /supabase\.co\/auth\/v1|sb_secret_|service_role_key/);
assert.doesNotMatch(
  source,
  /127\.0\.0\.1:4313|doji_admin_staging_dev_4313|Local development → Staging/,
);
assert.doesNotMatch(
  source,
  /staging_development|DOJI_ADMIN_DEVELOPMENT_TOKEN|doji_admin_development_4313|\/api\/dev\/|Develop with staging/,
);
assert.doesNotMatch(source, /Impersonate user|Impersonate User/);
assert.doesNotMatch(
  source,
  /DojiPortalHealth/,
  'React must not ship the retained classic-script global',
);
const bytes = scripts.reduce(
  (sum, file) => sum + gzipSync(readFileSync(new URL(file, assets))).length,
  0,
);
// The routed workspace is deferred until verified sign-in. Keep the original entry
// budget; account separately for the newly connected sidebar/router in total bytes.
const entryPath = html.match(/src="([^\"]+\.js)"/)?.[1];
assert.ok(entryPath, 'Missing connected entry');
const initialPaths = new Set([
  entryPath,
  ...Array.from(
    html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="([^\"]+\.js)"/g),
    (match) => match[1]!,
  ),
]);
const entryBytes = [...initialPaths].reduce(
  (total, path) => total + gzipSync(readFileSync(localAsset(path))).length,
  0,
);
assert.ok(entryBytes <= 180 * 1024, 'Sign-in entry exceeds its existing JavaScript budget');
const authenticatedWorkspace = scripts.filter((file) => file.startsWith('ConnectedWorkspace-'));
assert.equal(authenticatedWorkspace.length, 1, 'Authenticated workspace must remain deferred');
assert.ok(!html.includes(authenticatedWorkspace[0]!), 'Do not preload the workspace at sign-in');
// Operations is a separately deferred read-only route, with its own 16 KiB budget.
// The whole-workspace allowance grows by 15 KiB for this feature; sign-in stays at 180.
const operations = scripts.filter((file) => file.startsWith('OperationsRecord-'));
assert.equal(operations.length, 1, 'Operations must stay in its own deferred chunk');
const operationsBytes = gzipSync(readFileSync(new URL(operations[0]!, assets))).length;
assert.ok(operationsBytes <= 16 * 1024, 'Operations route exceeds its JavaScript budget');
assert.ok(!html.includes(operations[0]!), 'Operations must not preload during sign-in');
const charts = scripts.filter((file) => file.startsWith('LineChart-'));
assert.equal(charts.length, 1, 'Community charts must remain independently lazy-loaded');
const chartBytes = gzipSync(readFileSync(new URL(charts[0]!, assets))).length;
assert.ok(chartBytes <= 110 * 1024, 'Community chart exceeds its explicit library budget');
assert.ok(!html.includes(charts[0]!), 'Charts must not preload during sign-in');
const safety = scripts.filter((file) => file.startsWith('SafetyRecord-'));
assert.equal(safety.length, 1, 'Safety records must remain deferred');
assert.ok(!html.includes(safety[0]!), 'Safety records must not preload during sign-in');
assert.ok(
  gzipSync(readFileSync(new URL(safety[0]!, assets))).length <= 8 * 1024,
  'Safety record exceeds its feature budget',
);
const moderation = scripts.filter((file) => file.startsWith('ModerationRecord-'));
assert.equal(moderation.length, 1, 'Moderation records must remain deferred');
assert.ok(!html.includes(moderation[0]!), 'Moderation records must not preload during sign-in');
assert.ok(
  gzipSync(readFileSync(new URL(moderation[0]!, assets))).length <= 8 * 1024,
  'Moderation record exceeds its feature budget',
);
// Privacy reads and actions are an explicitly budgeted, deferred feature. Preserve the prior
// core allowance instead of silently relaxing it for every other route.
let privacyBytes = 0;
for (const prefix of [
  'PrivacyQueue-',
  'PrivacyRecord-',
  'privacy-record-',
  'privacy-command-',
  'privacy-create-',
]) {
  const matches = scripts.filter((file) => file.startsWith(prefix));
  assert.equal(matches.length, 1, prefix + ' must remain independently deferred');
  assert.ok(!html.includes(matches[0]!), prefix + ' must not preload during sign-in');
  privacyBytes += gzipSync(readFileSync(new URL(matches[0]!, assets))).length;
}
assert.ok(privacyBytes <= 17 * 1024, 'Privacy workflow exceeds its explicit feature budget');
// Request creation includes the stock MUI date picker. Its route and the shared
// deferred MUI field/helper chunks have a separate allowance, not a sign-in increase.
let formBytes = 0;
for (const prefix of [
  'PrivacyCreate-',
  // Shared stock date-picker moved out of PrivacyCreate when the editor reused it.
  'AdapterDayjs-',
  'objectWithoutPropertiesLoose-',
  'FormControlLabel-',
  'AccordionSummary-',
]) {
  const matches = scripts.filter((file) => file.startsWith(prefix));
  assert.equal(matches.length, 1, prefix + ' must remain deferred');
  assert.ok(!html.includes(matches[0]!), prefix + ' must not preload during sign-in');
  formBytes += gzipSync(readFileSync(new URL(matches[0]!, assets))).length;
}
assert.ok(formBytes <= 72 * 1024, 'Privacy creation and deferred MUI fields exceed their budget');
// Complete announcement composition uses 46.8 KiB for deferred editor, cancellation record and command.
// Keep the existing sign-in, core and shared-library caps; budget this feature alone.
let announcementBytes = 0;
for (const prefix of ['AnnouncementEditor-', 'AnnouncementRecord-', 'announcement-command-']) {
  const matches = scripts.filter((file) => file.startsWith(prefix));
  assert.equal(matches.length, 1, prefix + ' must remain independently deferred');
  assert.ok(!html.includes(matches[0]!), prefix + ' must not preload during sign-in');
  announcementBytes += gzipSync(readFileSync(new URL(matches[0]!, assets))).length;
}
assert.ok(announcementBytes <= 48 * 1024, 'Announcement editor/command exceeds its feature budget');
// Backend receipts load only when their tab opens. Allocate within the unchanged
// total bundle cap and sign-in budget. The shared validating projection stays in
// Operations; its measured 1.1 KiB growth receives 2 KiB from the same total cap.
const workflowFiles = scripts.filter((file) => file.startsWith('OperationsWorkflows-'));
assert.equal(workflowFiles.length, 1, 'Backend receipts must remain independently deferred');
assert.ok(!html.includes(workflowFiles[0]!), 'Do not preload backend receipts at sign-in');
const workflowBytes = gzipSync(readFileSync(new URL(workflowFiles[0]!, assets))).length;
assert.ok(workflowBytes <= 5 * 1024, 'Backend receipts exceed their deferred feature budget');
// Optional cached-health logic is independently gated within the unchanged total cap.
const summaryFiles = scripts.filter((file) => file.startsWith('HealthSummaryStatus-'));
assert.equal(summaryFiles.length, 1, 'Cached health logic must remain independently deferred');
assert.ok(!html.includes(summaryFiles[0]!), 'Do not preload cached health logic at sign-in');
const summaryBytes = gzipSync(readFileSync(new URL(summaryFiles[0]!, assets))).length;
assert.ok(summaryBytes <= 2 * 1024, 'Cached health logic exceeds its feature budget');
assert.ok(
  // Standard Drawer, AppBar, account Menu, icons and identity-aware tables plus intake:
  // measured 280.2 KiB core; add 24 KiB explicitly, with sign-in still capped at 180.
  // Portal home cards and the searchable access manager add 8.3 KiB to core.
  // Unified business history, bounded page-size controls and health-source diagnostics
  // use 293.9 KiB of core. Allocate 4 KiB of the existing total allowance here;
  // total stays 507 KiB and sign-in stays 180 KiB.
  // Personal/lifecycle history adds 1.8 KiB: explicit 2 KiB deferred allocation.
  bytes -
    chartBytes -
    privacyBytes -
    formBytes -
    announcementBytes -
    workflowBytes -
    summaryBytes <=
    298 * 1024,
  `Core workspace uses ${bytes - chartBytes - privacyBytes - formBytes - announcementBytes - workflowBytes - summaryBytes} bytes gzip; budget is ${298 * 1024}`,
);
// Add 5 KiB for bounded idea history, closed-safety navigation and audit handoff.
// Keep sign-in capped at 180 KiB; the history UI and parser must remain deferred.
// Add 1 KiB to the non-chart allowance for manager idea reassignment, reusing
// the shared reviewer picker. Privacy workflow and stock MUI fields are budgeted above.
// Exact-content inspection, confirmation and atomic handoff add 4 KiB to core.
// Total remains 425 KiB and sign-in remains 180 KiB; tighten the safety route to 8 KiB.
for (const [prefix, limit] of [
  ['ModerationActions-', 6],
  ['IdeaRecord-', 5],
  // Shared-component tree shaking repartitions imports; measured 2.14 KiB, no new audit read.
  ['AuditRecord-', 2.25],
  ['TeamRecord-', 7],
  ['AuditDetail-', 2],
  ['AuditExportButton-', 2],
  ['IdeaArchive-', 4],
  ['safety-target-', 1],
  ['safety-report-', 1],
  ['WorkspaceOverview-', 5],
  ['AnnouncementsQueue-', 2],
  // Record now includes the explicit audited cancellation dialog (2.1 KiB measured).
  ['AnnouncementRecord-', 2.5],
  ['announcements-', 2],
] as const) {
  const matches = scripts.filter((file) => file.startsWith(prefix));
  assert.equal(matches.length, 1, prefix + ' must remain independently deferred');
  assert.ok(!html.includes(matches[0]!), prefix + ' must not preload during sign-in');
  assert.ok(
    gzipSync(readFileSync(new URL(matches[0]!, assets))).length <= limit * 1024,
    prefix + ' exceeds its feature budget',
  );
}
// Overview and bounded announcement reads add 4.5 KiB measured: allocate 5 KiB
// explicitly to this feature. Keep the 180 KiB sign-in entry and other route caps.
// The design-system revision measures 445.7 KiB total; allocate 20 KiB over 430.
// Home and people management measure 452.4 KiB total; sign-in remains capped at 180.
// Measured 501.3 KiB with full composition: explicit 50 KiB feature allocation.
// History integration measures 507.8 KiB; allocate 2 KiB, leaving sign-in unchanged.
assert.ok(bytes <= 509 * 1024, 'Workspace plus deferred MUI libraries exceeds its total budget');
for (const path of initialPaths) {
  const initial = readFileSync(localAsset(path), 'utf8');
  assert.ok(
    !initial.includes('Idea history could not be verified.'),
    'History parser must not preload at sign-in',
  );
  assert.ok(
    !initial.includes('Personal history could not be verified.'),
    'Personal history parser must not preload at sign-in',
  );
  assert.ok(
    !initial.includes('Privacy record could not be verified.'),
    'Privacy parser must not preload at sign-in',
  );
  assert.ok(
    !initial.includes('Invalid privacy command.'),
    'Privacy commands must not preload at sign-in',
  );
  assert.ok(
    !initial.includes('Announcement receipt could not be verified.'),
    'Announcement transport/parser must not preload at sign-in',
  );
}
console.log(
  `Deferred announcement editor/command: ${(announcementBytes / 1024).toFixed(1)} KiB gzip.`,
);
console.log(`Deferred privacy workflow: ${(privacyBytes / 1024).toFixed(1)} KiB gzip.`);
console.log(`Deferred creation and MUI fields: ${(formBytes / 1024).toFixed(1)} KiB gzip.`);
console.log(`Deferred Community charts: ${(chartBytes / 1024).toFixed(1)} KiB gzip.`);
console.log(`Deferred Operations route: ${(operationsBytes / 1024).toFixed(1)} KiB gzip.`);
console.log(`All non-chart routes: ${((bytes - chartBytes) / 1024).toFixed(1)} KiB gzip.`);
console.log(
  `Sign-in entry: ${(entryBytes / 1024).toFixed(1)} KiB gzip; workspace loads after authentication.`,
);
console.log(
  `Connected candidate: ${(bytes / 1024).toFixed(1)} KiB gzip application JavaScript; existing external Ably SDK excluded.`,
);
console.log(
  'No runtime configuration, preview fixtures or source maps embedded. This is not production qualification.',
);
execFileSync(
  process.execPath,
  [
    fileURLToPath(new URL('./connected-initialization.ts', import.meta.url)),
    fileURLToPath(directory),
  ],
  { stdio: 'inherit', timeout: 15_000 },
);
