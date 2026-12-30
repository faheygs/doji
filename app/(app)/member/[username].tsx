import { useMemo, useCallback, useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, usePathname, useRouter, type Href } from 'expo-router';
import Toast from 'react-native-toast-message';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Spacing, webScrollParentStyle } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '@/lib/safeAreaLayout';
import { Text } from '@/components/ui/Text';
import { ProfileSkeleton } from '@/components/ui/LoadingSkeletons';
import { Button } from '@/components/ui/Button';
import { InlineFeedback } from '@/components/ui/InlineFeedback';
import { XPBar } from '@/components/gamification/XPBar';
import { BadgesGrid } from '@/components/gamification/BadgesGrid';
import {
  ProfileHeroRow,
  ProfileStatsStrip,
  ProfileStreakPair,
} from '@/components/profile/ProfileSections';
import { IconChevronLeft } from '@/components/icons/Icons';
import { ProfileFriendsSheet } from '@/components/profile/ProfileFriendsSheet';
import {
  useProfile,
  useFriendship,
  deriveFriendshipStatus,
  useSendFriendRequest,
  useRemoveFriend,
  useFriendCount,
} from '@/hooks/useProfile';
import { useCurrentProfilePost } from '@/hooks/useCurrentProfilePost';
import { useRespondToFriendRequest } from '@/hooks/useFriendRequests';
import { useBlockUser, useUnblockUser, useIsBlockedByMe } from '@/hooks/useBlockUser';
import { useReportFlow } from '@/contexts/ReportFlowContext';
import { useAuthStore } from '@/stores/useAuthStore';
import { FEED_TAB_HREF, goBackToExplicitReturn, hrefPreservingReturnTo } from '@/lib/navigationReturn';
import { normalizeUsernameInput } from '@/hooks/useUsernameAvailability';
import { useBadgeCategories, useBadgeTiers, useUserBadgeProgress } from '@/hooks/useBadges';
import type { BadgeProgressStats } from '@/lib/badgeProgress';
import { invalidateQueryRoots } from '@/lib/queryInvalidationBatcher';
import { countEarnedBadgeTiers } from '@/lib/badgeProgress';
import { ProfileManageMenu } from '@/components/profile/ProfileManageMenu';
import { useAppDialog } from '@/contexts/DialogContext';
import { ProfileFriendButton } from '@/components/profile/ProfileFriendButton';
import { ProfileCurrentPost } from '@/components/profile/ProfileCurrentPost';
import { useProfileNavigationStore } from '@/stores/useProfileNavigationStore';
import { NavigationOriginProvider } from '@/contexts/NavigationOriginContext';
import { friendshipMatchesTarget } from '@/lib/memberProfileQueries';
import { useProfileActionReadiness } from '@/hooks/useProfileActionReadiness';
import { useManualRefresh } from '@/hooks/useManualRefresh';
import { PausedReadFeedback } from '@/components/ui/PausedReadFeedback';
import { canKeepQueryDataOnError } from '@/lib/queryDisplayState';

export default function UserProfileScreen() {
  const params = useLocalSearchParams<{ username: string | string[]; returnTo?: string }>();
  const username = useMemo(() => {
    const raw = params.username;
    const value = Array.isArray(raw) ? raw[0] : raw;
    return value ? normalizeUsernameInput(value) : undefined;
  }, [params.username]);
  const { returnTo } = params;
  const viewerId = useAuthStore(state => state.session?.user.id);
  return <MemberProfile key={`${viewerId}:${username}`} username={username} returnTo={returnTo} />;
}

function MemberProfile({ username, returnTo }: { username?: string; returnTo?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const navigationOrigin = useMemo(
    () => String(hrefPreservingReturnTo(pathname, returnTo)),
    [pathname, returnTo],
  );
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { showDialog } = useAppDialog();
  const currentProfile = useAuthStore((s) => s.profile);
  const viewerId = useAuthStore(state => state.session?.user.id);
  const pendingUsername = useProfileNavigationStore((s) => s.pendingUsername);
  const clearPendingProfile = useProfileNavigationStore((s) => s.clear);
  const [friendsSheetVisible, setFriendsSheetVisible] = useState(false);
  const openReport = useReportFlow();
  const [friendActionError, setFriendActionError] = useState<string | null>(null);

  const openFriendsList = useCallback(() => {
    Haptics.selectionAsync();
    setFriendsSheetVisible(true);
  }, []);

  const profileQuery = useProfile(username);
  const routeReady = !pendingUsername || pendingUsername === username;
  const profile = routeReady && profileQuery.data?.username === username &&
    (!profileQuery.error || canKeepQueryDataOnError(profileQuery.data, profileQuery.error)) ? profileQuery.data : null;
  const blockedByUser = routeReady && profileQuery.blockedByUser;
  const isLoading = profileQuery.isLoading || !routeReady;
  const friendshipQuery = useFriendship(profile?.id);
  const friendship = friendshipQuery.data;
  const relationshipKnown = friendshipMatchesTarget(friendship, viewerId, profile?.id);
  const friendshipStatus = relationshipKnown ? deriveFriendshipStatus(friendship, viewerId) : undefined;
  const { data: friendCount = 0 } = useFriendCount(profile?.id);
  const { data: currentPost, isLoading: currentPostLoading } = useCurrentProfilePost(profile?.id);
  const sendRequest = useSendFriendRequest();
  const respondRequest = useRespondToFriendRequest();
  const removeFriend = useRemoveFriend();
  const blockUser = useBlockUser();
  const unblockUser = useUnblockUser();
  const blockQuery = useIsBlockedByMe(profile?.id);
  const isBlockedByMe = blockQuery.data;
  const entryReady = useProfileActionReadiness(profile?.id, friendshipQuery, blockQuery);
  const actionsReady = relationshipKnown && isBlockedByMe !== undefined && entryReady;
  const actionReadError = friendshipQuery.isError || blockQuery.isError;
  const actionsEnabled = actionsReady && !actionReadError;
  const { data: categories = [] } = useBadgeCategories();
  const { data: tiers = [] } = useBadgeTiers();
  const { data: badgeProgress = [] } = useUserBadgeProgress(profile?.id);

  const badgeProgressStats = useMemo((): BadgeProgressStats | null => {
    if (!profile) return null;
    return {
      currentStreak: profile.current_streak ?? 0,
      longestStreak: profile.longest_streak ?? 0,
      totalCompletions: profile.total_completions ?? 0,
      xp: profile.xp ?? 0,
      level: profile.level ?? 0,
      reactionsReceived: profile.reactions_received ?? 0,
      reactionsGiven: profile.reactions_given ?? 0,
      pollVotes: 0,
      friendsCount: friendCount,
      challengeIdeasSubmitted: 0,
      challengeIdeasPicked: 0,
    };
  }, [profile, friendCount]);

  const badgeEarnedSummary = useMemo(
    () => countEarnedBadgeTiers(tiers, badgeProgress, badgeProgressStats),
    [tiers, badgeProgress, badgeProgressStats],
  );

  const handleBack = () => {
    clearPendingProfile();
    goBackToExplicitReturn(router, returnTo, FEED_TAB_HREF);
  };

  useEffect(() => {
    if (currentProfile?.username === username) {
      clearPendingProfile();
      router.replace('/(app)/profile' as Href);
    }
  }, [clearPendingProfile, currentProfile?.username, username, router]);

  useEffect(() => {
    if (pendingUsername === username && (profile || profileQuery.isFetched)) {
      clearPendingProfile();
    }
  }, [clearPendingProfile, pendingUsername, profile, profileQuery.isFetched, username]);

  const refreshProfile = useCallback(async () => {
    if (!profile?.id) return;
      await invalidateQueryRoots(queryClient, [
        'profile',
        'profilePost',
        'friendship',
        'friendCount',
        'friends',
        'userBadgeProgress',
      ]);
  }, [profile?.id, queryClient]);
  const { refreshing, handleRefresh: onRefresh } = useManualRefresh(refreshProfile);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: colors.background,
        },
        scrollContent: {
          paddingBottom: Spacing.xxl,
        },
        topBar: {
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: Spacing.lg,
          paddingTop: Spacing.xs,
          paddingBottom: Spacing.lg,
          gap: Spacing.sm,
        },
        topBarSpacer: { flex: 1 },
        topActions: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: Spacing.sm,
        },
        centered: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        },
        section: { paddingHorizontal: Spacing.md, marginTop: Spacing.lg },
        sectionHeader: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: Spacing.md,
        },
      }),
    [colors],
  );

  if (currentProfile?.username === username) {
    return null;
  }

  const headerBack = (
    <TouchableOpacity
      onPress={handleBack}
      hitSlop={16}
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPressIn={() => Haptics.selectionAsync()}
    >
      <IconChevronLeft size={26} color={colors.textSecondary} />
    </TouchableOpacity>
  );

  if ((isLoading || profileQuery.isPaused) && !profile) {
    return (
      <SafeAreaView
        edges={TAB_SCREEN_SAFE_AREA_EDGES}
        style={[styles.container, webScrollParentStyle]}
      >
        <View style={styles.topBar}>
          {headerBack}
          <View style={{ flex: 1 }} />
        </View>
        {profileQuery.isPaused ? <PausedReadFeedback paused subject="this profile" /> : <ProfileSkeleton />}
      </SafeAreaView>
    );
  }

  if (profileQuery.isError && !profile) {
    return <SafeAreaView edges={TAB_SCREEN_SAFE_AREA_EDGES} style={styles.container}>
      <View style={styles.topBar}>{headerBack}</View>
      <InlineFeedback title="Could not load profile" message="Check your connection and try again." />
      <Button onPress={() => { void profileQuery.refetch(); }}>Retry</Button>
    </SafeAreaView>;
  }

  if (blockedByUser || !profile) {
    return (
      <SafeAreaView
        edges={TAB_SCREEN_SAFE_AREA_EDGES}
        style={[styles.container, webScrollParentStyle]}
      >
        <View style={styles.topBar}>
          {headerBack}
          <View style={{ flex: 1 }} />
        </View>
        <View style={styles.centered}>
          <Text variant="headingMedium">
            {blockedByUser ? 'This user has blocked you' : 'User not found'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const isFriend = friendshipStatus === 'friends';
  const pendingIncoming = friendshipStatus === 'pending_in';

  const handleFriendAction = () => {
    if (!actionsEnabled) return;
    setFriendActionError(null);
    if (isFriend) return;
    if (pendingIncoming && friendship?.id) {
      respondRequest.mutate(
        { friendshipId: friendship.id, accept: true },
        {
          onError: () =>
            setFriendActionError(
              'Could not accept the request. Your previous status was restored; try again.',
            ),
        },
      );
      return;
    }
    if (friendshipStatus === 'none' && profile) {
      sendRequest.mutate(
        { addresseeId: profile.id },
        {
          onError: () =>
            setFriendActionError(
              'Could not send the request. Check your connection and try again.',
            ),
        },
      );
    }
  };

  const handleRemoveFriend = () => {
    if (!actionsEnabled || !profile || !friendship?.id) return;
    showDialog({
      title: 'Unfriend?',
      message: `Remove ${profile.display_name} from your friends?`,
      actions: [
        { label: 'Cancel', variant: 'cancel' },
        {
          label: 'Unfriend',
          variant: 'destructive',
          onPress: () => {
            setFriendActionError(null);
            void removeFriend.mutateAsync({ friendshipId: friendship.id }).catch(() => {
              setFriendActionError('Friend removal could not be confirmed. Check your connection and friendship status before trying again.');
            });
          },
        },
      ],
    });
  };

  const handleBlockUser = () => {
    if (!actionsEnabled || !profile) return;
    showDialog({
      title: 'Block user?',
      message: `Block ${profile.display_name}? Their content will leave your feed immediately. Use Report separately if you also want our moderation team to review the account.`,
      actions: [
        { label: 'Cancel', variant: 'cancel' },
        {
          label: 'Block',
          variant: 'destructive',
          onPress: () =>
            blockUser.mutate(
              { blockedUserId: profile.id, friendshipId: friendship?.id },
              { onSuccess: handleBack },
            ),
        },
      ],
    });
  };

  const handleUnblockUser = () => {
    if (!actionsEnabled || !profile) return;
    showDialog({
      title: 'Unblock user?',
      message: `Unblock ${profile.display_name}? They'll be able to see your posts and interact with you again.`,
      actions: [
        { label: 'Cancel', variant: 'cancel' },
        {
          label: 'Unblock',
          onPress: () =>
            unblockUser.mutate(
              { blockedUserId: profile.id },
              {
                onSuccess: () =>
                  Toast.show({ type: 'success', text1: `${profile.display_name} unblocked` }),
              },
            ),
        },
      ],
    });
  };

  return (
    <NavigationOriginProvider origin={navigationOrigin}>
    <SafeAreaView
      edges={TAB_SCREEN_SAFE_AREA_EDGES}
      style={[styles.container, webScrollParentStyle]}
    >
      <ScrollView
        style={webScrollParentStyle}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />
        }
      >
        <View style={styles.topBar}>
          {headerBack}
          <View style={styles.topBarSpacer} />
          <View style={styles.topActions}>
            <ProfileFriendButton ready={actionsReady} blocked={!!isBlockedByMe} status={friendshipStatus}
              error={actionReadError}
              busy={sendRequest.isPending || respondRequest.isPending || removeFriend.isPending}
              onPress={isFriend ? handleRemoveFriend : handleFriendAction} />
            <ProfileManageMenu
              ready={actionsEnabled}
              isBlocked={!!isBlockedByMe}
              busy={removeFriend.isPending || blockUser.isPending || unblockUser.isPending}
              onBlock={handleBlockUser}
              onUnblock={handleUnblockUser}
              onReport={() => openReport({ reportedUserId: profile.id })}
            />
          </View>
        </View>

        {actionReadError ? (
          <View style={{ marginHorizontal: Spacing.lg }}>
            <InlineFeedback title="Could not load friendship status" message="Your profile is available. Retry to load its actions." />
            <Button onPress={() => { void friendshipQuery.refetch(); void blockQuery.refetch(); }}>Retry actions</Button>
          </View>
        ) : null}

        {friendActionError ? (
          <InlineFeedback
            title="Friendship not updated"
            message={friendActionError}
            style={{ marginHorizontal: Spacing.lg, marginBottom: Spacing.md }}
          />
        ) : null}

        <ProfileHeroRow profile={profile} showLevel />

        <View style={{ paddingHorizontal: Spacing.lg, marginTop: Spacing.lg }}>
          <XPBar xp={profile.xp ?? 0} level={profile.level ?? 1} />
        </View>

        <ProfileStatsStrip
          friendCount={friendCount}
          responses={profile.total_completions ?? 0}
          reactions={profile.reactions_given ?? 0}
          style={{ marginTop: Spacing.lg }}
          onPressFriends={openFriendsList}
        />

        <ProfileStreakPair
          currentStreak={profile.current_streak ?? 0}
          bestStreak={profile.longest_streak ?? 0}
          style={{ marginTop: Spacing.md }}
        />

        <ProfileCurrentPost post={currentPost} loading={currentPostLoading} />

        {categories.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text variant="headingMedium">Badges</Text>
              <Text variant="caption" color={colors.textTertiary}>
                {badgeEarnedSummary.earned}/{badgeEarnedSummary.total}
              </Text>
            </View>
            <BadgesGrid
              readOnly
              categories={categories}
              tiers={tiers}
              progress={badgeProgress}
              progressStats={badgeProgressStats}
            />
          </View>
        ) : null}
      </ScrollView>
      {friendsSheetVisible ? (
        <ProfileFriendsSheet
          visible
          onClose={() => setFriendsSheetVisible(false)}
          profileUserId={profile.id}
          ownerDisplayName={profile.display_name}
        />
      ) : null}

    </SafeAreaView>
    </NavigationOriginProvider>
  );
}
