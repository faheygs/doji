import fs from 'node:fs';
import path from 'node:path';

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

describe('mobile data architecture', () => {
  it('uses one socket transport and repairs state from Postgres', () => {
    const layout = read('app/(app)/_layout.tsx');
    const realtime = read('hooks/useDomainRealtime.ts');
    const client = read('lib/realtimeClient.ts');
    expect(layout).toContain('useDomainRealtime(session?.user?.id)');
    expect(layout).not.toContain('useAppRealtime');
    expect(realtime).toContain('startResilientRealtimeSubscription');
    expect(realtime).toContain('reconcileAppQueries');
    expect(client).toContain('realtime.connect()');
    expect(client).not.toContain('Math.random() * 2_000');
    expect(realtime).toContain('100 + Math.floor(Math.random() * 400)');
  });

  it('prepares only incoming realtime media before stable feed presentation', () => {
    const feed = read('app/(app)/(tabs)/index.tsx');
    const card = read('components/feed/PostCard.tsx');
    const frame = read('components/feed/PostMediaFrame.tsx');
    expect(feed).toContain('usePreparedFeedPosts');
    expect(feed).toContain('useStableFeedPresentation(presentationReadyPosts');
    const readiness = read('hooks/usePreparedFeedPosts.ts');
    expect(readiness).toContain('The first authoritative/cache snapshot is already the feed');
    expect(readiness).toContain('const isHeadInsert = firstKnownIndex < 0 || index < firstKnownIndex');
    const preparation = read('lib/feedPostPreparation.ts');
    expect(preparation).toContain('ExpoImage.writeToCacheAsync(downloadedFile.uri, cacheKey)');
    expect(preparation).toContain('ExpoImage.getCachePathAsync(cacheKey)');
    expect(card).toContain('<PostMediaFrame');
    expect(frame).toContain("cacheKey: postMediaCacheKey(reference, 'feed')");
    expect(frame).toContain("postMediaCacheKey(thumbRef, 'thumbnail')");
    expect(preparation).toContain("const resolvedPosts = await signPostMedia(posts, 'feed')");
    expect(preparation).toContain('prepareImage(post.photo_url, resolved.photo_url)');
  });

  it('keeps query snapshots across quick background and slow local restoration', () => {
    const persistence = read('components/QueryCachePersistence.tsx');
    const policy = read('lib/queryPersistence.ts');
    expect(persistence).toContain("AppState.addEventListener('change'");
    expect(persistence).toContain('persistNow();');
    expect(persistence).toContain('void cacheRead');
    expect(persistence).toContain('useAuthStore.subscribe(');
    expect(persistence).toContain('pendingRestore = { userId, raw };');
    expect(persistence).toContain('restoreCache();');
    expect(persistence).toContain('MAX_PERSISTED_QUERIES');
    expect(policy).toContain("'commentLikes'");
    expect(policy).toContain("'comments'");
    expect(policy).toContain("'reactions'");
  });

  it('scopes viewer-sensitive poll caches to the signed-in user', () => {
    const card = read('components/feed/PollResultCard.tsx');
    expect(card).toContain("['pollResults', dailyEventId, feedAudience, userId]");
    expect(card).toContain(
      "['pollVotersDetail', dailyEventId, voterModal?.optionId, feedAudience, userId]",
    );
  });

  it('keeps cached cards correct when comment moderation changes', () => {
    const card = read('components/feed/PostCard.tsx');
    expect(card).toContain('a.comments_disabled !== b.comments_disabled');
  });

  it('does not flash a feed empty state while cold cached data reconciles', () => {
    const feed = read('app/(app)/(tabs)/index.tsx');
    expect(feed).toContain('isFetching: feedFetching');
    expect(feed).toContain('feedFetching || latestPosts.length > 0');
    expect(feed).toContain('if ((feedError || eventFailure || missingPoll || missingSubmittedFeed) && posts.length === 0 && !feedPaused && !eventPaused)');
    expect(feed).toContain('canKeepQueryDataOnError(feedPages, feedFailure)');
    expect(feed).toContain('awaitingSubmissionFeed(userId, userEvent?.id)');
    expect(feed).toContain('loading={showInitialFeedSkeleton}');
  });

  it('registers native push endpoints and keeps Expo only as a migration fallback', () => {
    const client = read('lib/pushNotifications.ts');
    const fanout = read('supabase/functions/fanout-doji-push/index.ts');
    const schema = read('supabase/migrations/20260818160000_native_push_endpoints.sql');
    expect(client).toContain('getDevicePushTokenAsync');
    expect(client).toContain('setNotificationChannelAsync');
    expect(client.indexOf('ensureAndroidNotificationChannel()')).toBeLessThan(
      client.indexOf('getPermissionsAsync()'),
    );
    expect(client).toContain("executeCommand('register_native_push_endpoint'");
    expect(client).toContain("recordOperationalFailure('push', 'expo-token-fallback'");
    expect(client).not.toContain("reportOperationalFailure('push', 'expo-token-fallback'");
    expect(schema).toContain('create table public.device_push_endpoints');
    expect(fanout).toContain('sendApnsMessage');
    expect(fanout).toContain('sendFcmMessage');
    expect(fanout).toContain('notificationContractVersion');
    expect(fanout).toContain("? 'doji-live'");
    expect(fanout).toContain(": 'doji-alerts'");
    expect(fanout).toContain('expoFallback');
  });

  it('routes engagement to mounted post channels without granting history access', () => {
    const migration = read('supabase/migrations/20260818170000_post_scoped_realtime.sql');
    const capabilityContract = read(
      'supabase/migrations/20260824231500_single_round_trip_realtime_auth.sql',
    );
    const token = read('supabase/functions/realtime-token/index.ts');
    expect(migration).toContain("'post:' || post_id::text");
    expect(migration).toContain("effective_available_at := date_trunc('second'");
    expect(token).toContain("capability[`post:${postId}`] = ['subscribe']");
    expect(token).toContain("'get_realtime_token_capabilities'");
    expect(capabilityContract).toContain('and public.can_view_full_post(post_id, uid)');
    expect(capabilityContract).toContain('requested_count > 64');
    expect(token).not.toContain("'post:*': ['subscribe']");
    expect(token).not.toContain("['subscribe', 'history']");
    const postHook = read('hooks/usePostRealtimeInvalidation.ts');
    expect(postHook).toContain("rewind: '10s'");
    expect(postHook).toContain("scope: 'post'");
    expect(postHook).toContain('onAccessUnavailable');
    const client = read('lib/realtimeClient.ts');
    expect(client).toContain('subscriptionCounts');
    expect(client).toContain('.detach()');
    expect(client).toContain('realtime.channels.release(channelName)');
  });

  it('authorizes admin realtime without exposing private profile columns', () => {
    const token = read('supabase/functions/realtime-token/index.ts');
    const capabilityContract = read(
      'supabase/migrations/20260924140000_isolate_admin_realtime_capabilities.sql',
    );
    expect(token).toContain("'get_realtime_token_capabilities'");
    expect(token).toContain("'get_admin_realtime_token_capabilities'");
    expect(token).toContain("capabilityScope: adminRequest ? 'admin' : 'mobile'");
    expect(token).not.toContain("select('is_admin')");
    expect(capabilityContract).toContain('select coalesce(profile.is_admin, false)');
    expect(capabilityContract).toContain("auth.jwt() ->> 'aal'");
    expect(capabilityContract).toContain("admin_user_has_permission('moderation.read')");
    expect(capabilityContract).toContain("'userId', uid");
    expect(capabilityContract).toContain("'isAdmin', coalesce(is_admin, false)");
    expect(capabilityContract).toContain("'isAdmin', true");
  });

  it('keeps authenticated RLS helpers executable after function hardening', () => {
    const grants = read('supabase/migrations/20260818240000_restore_policy_helper_execute.sql');
    expect(grants).toContain('grant execute on function public.can_access_daily_event(uuid, uuid)');
    expect(grants).toContain(
      'grant execute on function public.can_view_full_post(uuid, uuid, uuid, uuid, boolean)',
    );
    expect(grants).toContain('grant execute on function public.is_current_user_admin()');
    expect(grants).toContain('drop policy if exists posts_read_own');
    expect(grants).toContain('drop policy if exists posts_read_friends');
  });

  it('replays the reserved-upload policy without requiring storage table ownership', () => {
    const migration = read(
      'supabase/migrations/20260831235500_allow_reserved_post_media_upload_reads.sql',
    );
    expect(migration).toContain('create policy "post_media_read_own_reserved_upload"');
    expect(migration).not.toContain('comment on policy "post_media_read_own_reserved_upload"');
  });
});
