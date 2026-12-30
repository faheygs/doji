const database = 'ohrcupagdoilkwhecict.supabase.co';
const gateway = 'doji-orchestrator-staging.faheygs.workers.dev';
const { recoveryEnvironment }:
  import('../nativeRecoveryPolicy.cts').NativeRecoveryPolicy = require('../nativeRecoveryPolicy.cts');
const builder = 'OkHttpClientProvider.createClient(reactContext)\n      .newBuilder()\n';
const start = 'request.start(client, url, requestInit, requestBody)';
const selectedStart = 'request.start(connectionRecovery.select(url), url, requestInit, requestBody)';
function binding(host: string, gatewayHost: string) {
  const environment = recoveryEnvironment(host, gatewayHost);
  const identities = environment === 'staging'
    ? '"com.doit.challengeapp.development", "com.doit.challengeapp.staging"'
    : '"com.doit.challengeapp"';
  return {
    legacy: `DojiReadConnectionRecovery.builder(OkHttpClientProvider.createClient(reactContext), "${host}", "${gatewayHost}")\n`,
    recovery: `  private val connectionRecovery by lazy {
    check(reactContext.packageName in listOf(
      ${identities}))
    DojiPoolGenerationRecovery(client)
  }
`,
  };
}

// Reverse only the exact owned transform before the enclosing SDK hash check.
// Modified/duplicate blocks remain and fail that check; never normalize arbitrary code.
function restorePoolRecovery(source: string, host = database, gatewayHost = gateway): string {
  const { recovery, legacy } = binding(host, gatewayHost);
  if (!source.includes(recovery)) return source;
  if ([recovery, selectedStart, builder].some(anchor => source.split(anchor).length !== 2))
    throw Error('Expo pool-recovery source changed');
  return source.replace(recovery, '').replace(selectedStart, start).replace(builder, legacy);
}

function applyPoolRecovery(source: string, host: string, gatewayHost: string): string {
  const { recovery, legacy } = binding(host, gatewayHost);
  const cookie = '  private val cookieHandler by lazy';
  for (const anchor of [legacy, start, cookie]) {
    if (source.split(anchor).length !== 2) throw Error('Unexpected Expo pool-recovery anchor');
  }
  return source.replace(legacy, builder).replace(cookie, recovery + cookie).replace(start, selectedStart);
}

module.exports = { restorePoolRecovery, applyPoolRecovery };
export type StagingPoolRecovery = {
  restorePoolRecovery: typeof restorePoolRecovery;
  applyPoolRecovery: typeof applyPoolRecovery;
};
