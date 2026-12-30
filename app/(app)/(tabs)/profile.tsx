import { useMemo, useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Spacing, webScrollParentStyle } from '@/constants/theme';
import { useTheme } from '@/contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '@/lib/safeAreaLayout';
import { Text } from '@/components/ui/Text';
import { IconSettings } from '@/components/icons/Icons';
import { XPBar } from '@/components/gamification/XPBar';
import { BadgesGrid } from '@/components/gamification/BadgesGrid';
import {
  ProfileHeroRow,
  ProfileStatsStrip,
  ProfileStreakPair,
} from '@/components/profile/ProfileSections';
import { ProfileFriendsSheet } from '@/components/profile/ProfileFriendsSheet';
import { ProfileSubmissions } from '@/components/profile/ProfileSubmissions';
import { useAuthStore } from '@/stores/useAuthStore';
import { useBadgeCategories, useBadgeTiers, useUserBadgeProgress } from '@/hooks/useBadges';
import { useMySuggestions } from '@/hooks/useSuggestions';
import { useFriendCount } from '@/hooks/useProfile';
import { useCurrentProfilePost } from '@/hooks/useCurrentProfilePost';
import { useReactionsGivenCount } from '@/hooks/useReactionsGivenCount';
import { usePollVotesCount } from '@/hooks/usePollVotesCount';
import { useChangeProfilePhoto } from '@/hooks/useChangeProfilePhoto';
import { useSparksBalance } from '@/hooks/useSparks';
import { hrefWithReturnTo } from '@/lib/navigationReturn';
import { useNavigationOrigin } from '@/contexts/NavigationOriginContext';
import type { BadgeProgressStats } from '@/lib/badgeProgress';
import { invalidateQueryRoots } from '@/lib/queryInvalidationBatcher';
import { countEarnedBadgeTiers } from '@/lib/badgeProgress';
import type { Profile } from '@/types/database';
import { InlineFeedback } from '@/components/ui/InlineFeedback';
import { ProfileCurrentPost } from '@/components/profile/ProfileCurrentPost';
import { ProfileSaveRecovery } from '@/components/profile/ProfileSaveRecovery';
import { useFirstDojiWins } from '@/hooks/useFirstDojiWins';
import { useManualRefresh } from '@/hooks/useManualRefresh';
export default function MyProfileScreen() {
  const router = useRouter();
  const navigationOrigin = useNavigationOrigin();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const profile = useAuthStore((s) => s.profile) as Profile | null;
  const sparks = useSparksBalance();
  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const { openChangePhotoDialog, uploading, error: photoError, clearError } = useChangeProfilePhoto();
  const { data: categories = [] } = useBadgeCategories();
  const { data: firstDojiWins } = useFirstDojiWins(categories.some((category) => category.id === 'first_doji'));
  const { data: tiers = [] } = useBadgeTiers();
  const { data: badgeProgress = [] } = useUserBadgeProgress(profile?.id);
  const { data: friendCount = 0 } = useFriendCount(profile?.id);
  const { data: currentPost, isLoading: currentPostLoading } = useCurrentProfilePost(profile?.id);
  const { data: reactionsGiven = 0 } = useReactionsGivenCount(profile?.id);
  const { data: pollVotes = 0 } = usePollVotesCount(profile?.id);
  const suggestionsQuery = useMySuggestions(profile?.id);
  const { data: mySuggestions = [] } = suggestionsQuery;
  const [friendsSheetVisible, setFriendsSheetVisible] = useState(false);
  const openFriendsList = useCallback(() => {
    Haptics.selectionAsync();
    setFriendsSheetVisible(true);
  }, []);
  const badgeProgressStats = useMemo((): BadgeProgressStats | null => {
    if (!profile) return null;
    return {
      currentStreak: profile.current_streak ?? 0,
      longestStreak: profile.longest_streak ?? 0,
      totalCompletions: profile.total_completions ?? 0,
      xp: profile.xp ?? 0,
      level: profile.level ?? 0,
      reactionsReceived: profile.reactions_received ?? 0,
      reactionsGiven,
      pollVotes,
      firstDojiWins,
      friendsCount: friendCount,
      challengeIdeasSubmitted: mySuggestions.length,
      challengeIdeasPicked: mySuggestions.filter((s) => s.status === 'approved').length,
    };
  }, [profile, friendCount, reactionsGiven, pollVotes, mySuggestions, firstDojiWins]);

  const badgeEarnedSummary = useMemo(
    () => countEarnedBadgeTiers(tiers, badgeProgress, badgeProgressStats),
    [tiers, badgeProgress, badgeProgressStats],
  );

  const refreshProfile = useCallback(async () => {
    if (!profile?.id) return;
      await Promise.all([
        invalidateQueryRoots(queryClient, [
          'badgeCategories',
          'badgeTiers',
          'userBadgeProgress',
          'friendCount',
          'friends',
          'profileFriends',
          'mySuggestions',
          'reactionsGiven',
          'profile',
          'profilePost',
        ]),
        fetchProfile(profile.id),
      ]);
  }, [profile?.id, queryClient, fetchProfile]);
  const { refreshing, handleRefresh: onRefresh } = useManualRefresh(refreshProfile);
  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: { flex: 1, backgroundColor: colors.background },
        scrollContent: { paddingBottom: Spacing.xxl },
        topBar: {
          flexDirection: 'row',
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingHorizontal: Spacing.lg,
          paddingTop: Spacing.xs,
          paddingBottom: Spacing.xs,
        },
        heroRow: {
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: Spacing.md,
          paddingHorizontal: Spacing.lg,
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
  if (!profile) return null;

  return (
    <SafeAreaView
      edges={TAB_SCREEN_SAFE_AREA_EDGES}
      style={[styles.container, webScrollParentStyle]}
    >
      <ScrollView
        style={webScrollParentStyle}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} />
        }
      >
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => router.push(hrefWithReturnTo('/(app)/profile/settings', navigationOrigin))}
            hitSlop={16}
            accessibilityLabel="Settings"
            onPressIn={() => Haptics.selectionAsync()}
          >
            <IconSettings size={26} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <ProfileHeroRow
          profile={profile}
          onChangePhoto={openChangePhotoDialog}
          photoUploading={uploading}
        />
        <ProfileSaveRecovery onSaved={clearError} />
        {photoError ? (
          <InlineFeedback
            title="Could not update photo"
            message={photoError}
            style={{ marginHorizontal: Spacing.lg, marginTop: Spacing.sm }}
          />
        ) : null}

        <View style={{ paddingHorizontal: Spacing.lg, marginTop: Spacing.lg }}>
          <XPBar xp={profile.xp ?? 0} level={profile.level ?? 1} />
        </View>

        <ProfileStatsStrip
          friendCount={friendCount}
          responses={profile.total_completions ?? 0}
          reactions={reactionsGiven}
          style={{ marginTop: Spacing.lg }}
          onPressFriends={openFriendsList}
        />

        <ProfileStreakPair
          currentStreak={profile.current_streak ?? 0}
          bestStreak={profile.longest_streak ?? 0}
          sparks={sparks}
          onPressShop={() => {
            Haptics.selectionAsync();
            router.push(hrefWithReturnTo('/(app)/profile/shop', navigationOrigin));
          }}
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
              categories={categories}
              tiers={tiers}
              progress={badgeProgress}
              progressStats={badgeProgressStats}
            />
          </View>
        ) : null}

        <ProfileSubmissions
          data={suggestionsQuery.data}
          error={suggestionsQuery.error}
          isPending={suggestionsQuery.isPending} isPaused={suggestionsQuery.isPaused}
          isFetching={suggestionsQuery.isFetching}
          onRetry={() => void suggestionsQuery.refetch({ cancelRefetch: false })}
        />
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
  );
}
