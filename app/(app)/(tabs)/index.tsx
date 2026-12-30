import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  InteractionManager,
  type LayoutChangeEvent,
  type ViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useQueryClient } from '@tanstack/react-query';
import { Spacing, Radius, webScrollParentStyle } from '../../../constants/theme';
import { useTheme } from '../../../contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '../../../lib/safeAreaLayout';
import { Text } from '../../../components/ui/Text';
import { ProfileAvatar } from '../../../components/ui/ProfileAvatar';
import { PostCard } from '../../../components/feed/PostCard';
import { FirstDojiCard } from '../../../components/feed/FirstDojiCard';
import { useFirstDoji } from '../../../hooks/useFirstDoji';
import { FeedSkeleton } from '../../../components/feed/FeedSkeleton';
import { SkeletonSwap } from '../../../components/ui/SkeletonSwap';
import { ErrorState } from '../../../components/ui/ErrorState';
import { DojiHeaderBrand } from '../../../components/branding/DojiHeaderBrand';
import { NotificationSheet } from '../../../components/notifications/NotificationSheet';
import { ChallengeBanner } from '../../../components/challenge/ChallengeBanner';
import { UpcomingDojiBanner } from '../../../components/challenge/UpcomingDojiBanner';
import { IconBell } from '../../../components/icons/Icons';
import { useNotificationCenterContext } from '../../../contexts/NotificationCenterContext';
import { useUserEvent } from '../../../hooks/useUserEvent';
import { useSubmissionFeedFeedback } from '../../../hooks/useSubmissionFeedFeedback';
import { awaitingSubmissionFeed } from '../../../lib/submissionJourney';
import { useUpcomingDoji } from '../../../hooks/useUpcomingDoji';
import { prefetchFeedAudience, useFeed, type FeedAudience } from '../../../hooks/useFeed';
import { useAuthStore } from '../../../stores/useAuthStore';
import { isChallengeLive } from '../../../lib/challengeDay';
import { hasUnlockedFeed } from '../../../lib/participationGate';
import type { Post } from '../../../types/database';
import { useFocusedRealtimeInvalidation } from '../../../hooks/useFocusedRealtimeInvalidation';
import { realtimeQueryRoots } from '../../../lib/realtimeQueryRoots';
import { useFeedScreenStyles } from '../../../components/feed/useFeedScreenStyles';
import { useFeedAudiencePreference } from '../../../hooks/useFeedAudiencePreference';
import { useStableFeedPresentation } from '../../../hooks/useStableFeedPresentation';
import { usePreparedFeedPosts } from '../../../hooks/usePreparedFeedPosts';
import { feedMediaWindow } from '../../../lib/feedMediaWindow';
import { FeedAudienceMenu } from '../../../components/feed/FeedAudienceMenu';
import { useManualRefresh } from '../../../hooks/useManualRefresh';
import { PausedReadFeedback } from '../../../components/ui/PausedReadFeedback';
import { ReadFailureFeedback } from '../../../components/ui/ReadFailureFeedback';
import { canKeepQueryDataOnError } from '../../../lib/queryDisplayState';
export default function FeedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    postId?: string | string[];
    openComments?: string | string[];
  }>();
  const pendingPostId = useMemo(() => {
    const raw = params.postId;
    return typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : undefined;
  }, [params.postId]);
  const pendingOpenComments = useMemo(() => {
    const raw = params.openComments;
    const val = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : undefined;
    return val === '1' || val === 'true';
  }, [params.openComments]);
  const { colors } = useTheme();
  const styles = useFeedScreenStyles();
  const userId = useAuthStore((s) => s.session?.user?.id);
  const { audience, selectAudience } = useFeedAudiencePreference(userId);
  useFocusedRealtimeInvalidation('feed:public', realtimeQueryRoots, audience === 'everyone');
  const [focusPostId, setFocusPostId] = useState<string | null>(null);
  const [visiblePostIds, setVisiblePostIds] = useState<ReadonlySet<string>>(() => new Set());
  const [focusOpenComments, setFocusOpenComments] = useState(false);
  const [feedChromeBottom, setFeedChromeBottom] = useState(0);
  const flatListRef = useRef<FlatList<Post>>(null);
  const deepLinkHandledRef = useRef<string | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { data: userEvent, isLoading: userEventLoading, isPaused: eventPaused, error: eventFailure, refetch: refetchEvent } = useUserEvent();
  const { data: upcomingDoji } = useUpcomingDoji();
  const feedUnlocked = userEventLoading ? undefined : hasUnlockedFeed(userEvent);
  const { data: firstDoji } = useFirstDoji(userEvent?.daily_event_id, audience, feedUnlocked === true && !upcomingDoji);
  const {
    data: feedPages,
    isLoading: feedLoading,
    isFetching: feedFetching,
    isError: feedError,
    isPaused: feedPaused,
    error: feedFailure,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useFeed(audience, feedUnlocked, userEvent?.daily_event_id);
  const feedFailureMessage = useSubmissionFeedFeedback(userId, userEvent?.id, feedFailure, feedUnlocked === true && !!feedPages?.pages.some(page => page.length > 0) && !feedLoading && !feedFetching);
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const {
    unreadCount: notificationUnread,
    markBellOpened,
    dismissItem: dismissNotificationItem,
    clearNotificationHistory,
    items: notificationItems,
    isLoading: notificationsLoading,
    isPaused: notificationsPaused,
    isClearing: notificationsClearing,
    readError: notificationsReadError,
    isRefetching: notificationsRefetching,
    retryRead: retryNotificationsRead,
    markItemsSeen: markNotificationItemsSeen,
    markScopesSeen,
  } = useNotificationCenterContext();
  const outerStyle = useMemo(() => [styles.container, webScrollParentStyle], [styles.container]);
  const challengeIsLive = useMemo(() => {
    if (!userEvent?.daily_event?.fires_at) return false;
    return isChallengeLive(userEvent.daily_event.fires_at);
  }, [userEvent]);
  useFocusEffect(
    useCallback(() => {
      if (!challengeIsLive || !userEvent?.daily_event_id) return;
      markScopesSeen([{ scope_kind: 'daily_event', scope_id: userEvent.daily_event_id }]);
    }, [challengeIsLive, markScopesSeen, userEvent?.daily_event_id]),
  );
  const feedIdentity = `${userId ?? ''}:${userEvent?.daily_event_id ?? ''}:${audience}`;
  const latestPosts = useMemo(() => feedFailure && !canKeepQueryDataOnError(feedPages, feedFailure)
    ? [] : feedPages?.pages.flat() ?? [], [feedPages, feedFailure]);
  const hasFeed = feedPages !== undefined;
  const awaitingSubmittedFeed = awaitingSubmissionFeed(userId, userEvent?.id);
  const ownPostId = latestPosts.find(post => post.user_id === userId)?.id;
  const presentationReadyPosts = usePreparedFeedPosts(
    latestPosts,
    feedIdentity,
    feedUnlocked === true,
    feedPages !== undefined,
  );
  const scrollFeedToTop = useCallback(
    () => flatListRef.current?.scrollToOffset({ offset: 0, animated: true }),
    [],
  );
  const {
    posts,
    pendingNewPostCount,
    revealNewPosts,
    onScroll: handleFeedScroll,
  } = useStableFeedPresentation(presentationReadyPosts, feedIdentity, scrollFeedToTop);
  const showInitialFeedSkeleton =
    posts.length === 0 &&
    (!hasFeed || latestPosts.length > 0 || awaitingSubmittedFeed) &&
    (userEventLoading ||
      feedLoading ||
      feedFetching || latestPosts.length > 0 || (awaitingSubmittedFeed && !hasFeed));
  useEffect(() => {
    if (!userId || !userEvent?.daily_event_id || feedUnlocked === undefined || !hasFeed) return;
    // Warm authorized metadata only; this does not download the other tab's media.
    const nextAudience: FeedAudience = audience === 'friends' ? 'everyone' : 'friends';
    const task = InteractionManager.runAfterInteractions(() => {
      void prefetchFeedAudience(queryClient, {
        userId,
        dailyEventId: userEvent.daily_event_id,
        audience: nextAudience,
        unlocked: feedUnlocked,
      }, ownPostId);
    });
    return () => task.cancel();
  }, [audience, hasFeed, ownPostId, feedUnlocked, queryClient, userEvent?.daily_event_id, userId]);
  useEffect(() => {
    if (!pendingPostId || feedLoading) return;
    if (deepLinkHandledRef.current === pendingPostId) return;
    const idx = posts.findIndex((p) => p.id === pendingPostId);
    if (idx >= 0) {
      deepLinkHandledRef.current = pendingPostId;
      setFocusPostId(pendingPostId);
      setFocusOpenComments(pendingOpenComments);
      requestAnimationFrame(() => {
        flatListRef.current?.scrollToIndex({ index: idx, animated: true });
      });
      router.setParams({ postId: undefined, openComments: undefined, mentionCommentId: undefined });
      return;
    }
  }, [pendingPostId, pendingOpenComments, feedLoading, posts, router]);

  const shouldBlur = !hasUnlockedFeed(userEvent) && !userEventLoading;
  const refreshFeed = useCallback(async () => {
      await Promise.allSettled([
          refetch({ cancelRefetch: false }),
          queryClient.refetchQueries({
            predicate: (query) => {
              const root = query.queryKey[0];
              return root === 'userEvent' || root === 'pollResults' || root === 'firstDoji';
            },
            type: 'active',
          }),
      ]);
  }, [refetch, queryClient]);
  const { refreshing, handleRefresh } = useManualRefresh(refreshFeed);
  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleScrollToIndexFailed = useCallback(
    (info: { averageItemLength: number; index: number }) => {
      flatListRef.current?.scrollToOffset({
        offset: Math.max(0, info.averageItemLength * info.index),
        animated: true,
      });
    },
    [],
  );
  const handleOpenProfile = useCallback(() => {
    Haptics.selectionAsync();
    router.push('/(app)/profile' as never);
  }, [router]);
  const handleOpenNotifications = useCallback(() => {
    Haptics.selectionAsync();
    setNotificationsOpen(true);
  }, []);

  const mediaPostIds = useMemo(() => feedMediaWindow(posts, visiblePostIds), [posts, visiblePostIds]);
  const renderPost = useCallback(
    ({ item }: { item: Post }) => (
      <PostCard
        post={item}
        blurred={shouldBlur}
        realtimeActive={visiblePostIds.has(item.id)}
        mediaActive={mediaPostIds.has(item.id)}
        feedAudience={audience}
        initialCommentsOpen={focusPostId === item.id && focusOpenComments}
      />
    ),
    [shouldBlur, audience, focusPostId, focusOpenComments, visiblePostIds, mediaPostIds],
  );
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<Post>[] }) => {
      const next = new Set(
        viewableItems
          .filter((token) => token.isViewable && token.item?.id)
          .map((token) => token.item.id),
      );
      setVisiblePostIds((current) => {
        if (current.size === next.size && [...current].every((id) => next.has(id))) return current;
        return next;
      });
    },
  ).current;
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 15 }).current;

  const keyExtractorPost = useCallback((p: Post) => p.id, []);

  const refreshColors = useMemo(() => [colors.text], [colors.text]);
  const handleFeedChromeLayout = useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    const nextBottom = Math.ceil(y + height);
    setFeedChromeBottom((current) => current === nextBottom ? current : nextBottom);
  }, []);
  const FeedChrome = useCallback(
    () => (
      <View style={styles.feedChrome} onLayout={handleFeedChromeLayout}>
        <View style={styles.feedTopBar}>
          <View style={styles.feedTopInner}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
              <DojiHeaderBrand />
            </View>
            <View style={styles.topActions}>
              <TouchableOpacity
                onPress={handleOpenNotifications}
                style={[styles.actionHit, styles.bellWrap]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel={
                  notificationUnread > 0
                    ? `${notificationUnread} notification alerts`
                    : 'Notifications'
                }
              >
                <IconBell size={26} color={colors.text} />
                {notificationUnread > 0 ? (
                  <View style={styles.badge}>
                    <Text variant="bodySmall" style={styles.badgeText}>
                      {notificationUnread > 99 ? '99+' : notificationUnread}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleOpenProfile}
                style={styles.actionHit}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Your profile"
              >
                <ProfileAvatar profile={profile} size={36} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
        <FeedAudienceMenu audience={audience} onSelect={selectAudience} />
      </View>
    ),
    [styles, colors, notificationUnread, profile, handleFeedChromeLayout, handleOpenProfile,
      handleOpenNotifications, audience, selectAudience],
  );
  const ListHeader = useCallback(
    () => (
      <View style={styles.listHeader}>
        {upcomingDoji ? (
          <UpcomingDojiBanner firesAt={upcomingDoji.fires_at} />
        ) : userEventLoading ? (
          <View
            pointerEvents="none"
            style={{ paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm }}
            accessibilityLabel="Loading today's challenge"
          >
            <View
              style={{
                height: 64,
                borderRadius: Radius.md,
                backgroundColor: colors.surfaceMuted,
              }}
            />
          </View>
        ) : (
          <ChallengeBanner userEvent={userEvent ?? null} />
        )}
        {firstDoji ? <FirstDojiCard winner={firstDoji} /> : null}
      </View>
    ),
    [styles, colors, userEvent, userEventLoading, upcomingDoji, firstDoji],
  );

  const emptyCopy = useMemo(() => {
    if (audience === 'friends') {
      return {
        emptyHeading: 'Nothing from friends yet',
        emptyBody: 'Add friends to see their responses here.',
      };
    }
    if (!userEvent) {
      return {
        emptyHeading: 'Challenge incoming',
        emptyBody: "Today's challenge hasn't dropped yet.",
      };
    }
    if (challengeIsLive) {
      return {
        emptyHeading: 'Nothing yet',
        emptyBody: 'Be the first to respond.',
      };
    }
    return {
      emptyHeading: 'Challenge incoming',
      emptyBody: 'The challenge drops soon.',
    };
  }, [audience, userEvent, challengeIsLive]);

  const { emptyHeading, emptyBody } = emptyCopy;

  const ListEmptyComponent = useMemo(
    () => (
      <View style={styles.empty}>
        <Text variant="headingLarge">{emptyHeading}</Text>
        {emptyBody ? (
          <Text variant="body" color={colors.textSecondary} style={styles.emptyText}>
            {emptyBody}
          </Text>
        ) : null}
      </View>
    ),
    [styles.empty, styles.emptyText, colors.textSecondary, emptyHeading, emptyBody],
  );

  const missingPoll = feedUnlocked && userEvent?.challenge?.type === 'poll' &&
    hasFeed && !feedLoading && !feedFetching && latestPosts.length === 0;
  const missingSubmittedFeed = awaitingSubmittedFeed && hasFeed &&
    !feedLoading && !feedFetching && latestPosts.length === 0;
  if ((feedError || eventFailure || missingPoll || missingSubmittedFeed) && posts.length === 0 && !feedPaused && !eventPaused) {
    return (
      <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={outerStyle}>
        <FeedChrome />
        <ErrorState
          title="Couldn't load your feed"
          message={missingPoll ? 'Your vote was submitted. Reload the feed to load the poll results; you do not need to vote again.' : feedFailureMessage}
          actionLabel="Reload feed"
          onRetry={() => { void refetch({ cancelRefetch: false }); if (eventFailure) void refetchEvent({ cancelRefetch: false }); }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={outerStyle}>
      <FeedChrome />
      <PausedReadFeedback paused={feedPaused || eventPaused} subject="your feed" />
      {feedError && posts.length > 0 ? <ReadFailureFeedback
        message="Could not refresh your feed. Showing previously loaded posts."
        retrying={feedFetching} onRetry={() => void refetch({ cancelRefetch: false })} /> : null}
      <SkeletonSwap
        loading={showInitialFeedSkeleton}
        skeleton={
          <>
            <ListHeader />
            {feedUnlocked ? (
              <View style={styles.empty}>
                <ActivityIndicator color={colors.text} accessibilityLabel="Loading feed" />
              </View>
            ) : <FeedSkeleton challenge={userEvent?.challenge} />}
          </>
        }
      >
        <FlatList
          ref={flatListRef}
          style={webScrollParentStyle}
          data={posts}
          keyExtractor={keyExtractorPost}
          renderItem={renderPost}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          onScrollToIndexFailed={handleScrollToIndexFailed}
          onScroll={handleFeedScroll}
          scrollEventThrottle={16}
          ListHeaderComponent={ListHeader}
          ListEmptyComponent={feedPaused || eventPaused || eventFailure ? null : ListEmptyComponent}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.35}
          initialNumToRender={6}
          maxToRenderPerBatch={4}
          windowSize={7}
          removeClippedSubviews={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.text}
              colors={refreshColors}
            />
          }
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        />
      </SkeletonSwap>

      {pendingNewPostCount > 0 && feedChromeBottom > 0 ? (
        <TouchableOpacity
          onPress={revealNewPosts}
          style={[styles.newPostsButton, { top: feedChromeBottom + Spacing.sm }]}
          accessibilityRole="button"
          accessibilityLabel={`Show ${pendingNewPostCount} new ${pendingNewPostCount === 1 ? 'post' : 'posts'}`}
        >
          <Text variant="label" style={styles.newPostsText}>
            {pendingNewPostCount === 1 ? 'New post' : `${pendingNewPostCount} new posts`}
          </Text>
        </TouchableOpacity>
      ) : null}

      <NotificationSheet
        visible={notificationsOpen}
        items={notificationItems}
        isLoading={notificationsLoading} isPaused={notificationsPaused}
        isClearing={notificationsClearing}
        readError={notificationsReadError}
        isRefetching={notificationsRefetching}
        onRetryRead={() => void retryNotificationsRead()}
        onDismissItem={dismissNotificationItem}
        onClearHistory={clearNotificationHistory}
        onItemsVisible={markNotificationItemsSeen}
        onClose={() => {
          void markBellOpened();
          setNotificationsOpen(false);
        }}
      />
    </SafeAreaView>
  );
}
