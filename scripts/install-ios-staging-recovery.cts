const { readFileSync, writeFileSync, existsSync }: typeof import('node:fs') = require('node:fs');
const { resolve }: typeof import('node:path') = require('node:path');
const { installRecovery }: import('../plugins/ios-session-recovery/patch.cts').IOSSessionRecovery = require('../plugins/ios-session-recovery/patch.cts');
const root = resolve(__dirname, '..');
const installed = installRecovery(
  path => existsSync(resolve(root, path)) ? readFileSync(resolve(root, path), 'utf8') : '',
  (path, value) => writeFileSync(resolve(root, path), value), process.env, process.platform,
);
console.log(installed ? 'Environment-bound iOS recovery source prepared; no diagnostic collection.' : 'iOS recovery not applicable; no changes.');
