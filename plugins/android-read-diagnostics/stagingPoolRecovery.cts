const database = 'ohrcupagdoilkwhecict.supabase.co';
const gateway = 'doji-orchestrator-staging.faheygs.workers.dev';
const builder = 'OkHttpClientProvider.createClient(reactContext)\n      .newBuilder()\n';
const legacy = `DojiReadConnectionRecovery.builder(OkHttpClientProvider.createClient(reactContext), "${database}", "${gateway}")\n`;
const start = 'request.start(client, url, requestInit, requestBody)';
const selectedStart = 'request.start(connectionRecovery.select(url), url, requestInit, requestBody)';
const recovery = `  private val connectionRecovery by lazy {
    check(reactContext.packageName in listOf(
      "com.doit.challengeapp.development", "com.doit.challengeapp.staging"))
    DojiPoolGenerationRecovery(client)
  }
`;

function assertStaging(host: string, gatewayHost: string): void {
  if (host !== database || gatewayHost !== gateway)
    throw Error('Pool-generation recovery requires exact Staging destinations');
}

// Reverse only the exact owned transform before the enclosing SDK hash check.
// Modified/duplicate blocks remain and fail that check; never normalize arbitrary code.
function restorePoolRecovery(source: string): string {
  if (!source.includes(recovery)) return source;
  if ([recovery, selectedStart, builder].some(anchor => source.split(anchor).length !== 2))
    throw Error('Expo pool-recovery source changed');
  return source.replace(recovery, '').replace(selectedStart, start).replace(builder, legacy);
}

function applyPoolRecovery(source: string, host: string, gatewayHost: string): string {
  assertStaging(host, gatewayHost);
  const cookie = '  private val cookieHandler by lazy';
  for (const anchor of [legacy, start, cookie]) {
    if (source.split(anchor).length !== 2) throw Error('Unexpected Expo pool-recovery anchor');
  }
  return source.replace(legacy, builder).replace(cookie, recovery + cookie).replace(start, selectedStart);
}

module.exports = { assertStaging, restorePoolRecovery, applyPoolRecovery };
export type StagingPoolRecovery = {
  assertStaging: typeof assertStaging;
  restorePoolRecovery: typeof restorePoolRecovery;
  applyPoolRecovery: typeof applyPoolRecovery;
};
