import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FlatList, Keyboard, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, usePathname, useLocalSearchParams, type Href } from 'expo-router';
import { Spacing, webScrollParentStyle } from '../../../constants/theme';
import { useTheme } from '../../../contexts/ThemeContext';
import { TAB_SCREEN_SAFE_AREA_EDGES } from '../../../lib/safeAreaLayout';
import { Text } from '../../../components/ui/Text';
import { SearchField } from '../../../components/ui/SearchField';
import { ListRowsSkeleton } from '../../../components/ui/LoadingSkeletons';
import { SkeletonSwap } from '../../../components/ui/SkeletonSwap';
import { ReadFailureFeedback } from '../../../components/ui/ReadFailureFeedback';
import { PausedReadFeedback } from '../../../components/ui/PausedReadFeedback';
import { canKeepQueryDataOnError } from '../../../lib/queryDisplayState';
import { IconChevronLeft } from '../../../components/icons/Icons';
import { useSearchUsers } from '../../../hooks/useProfile';
import { useAuthStore } from '../../../stores/useAuthStore';
import { goBackToExplicitReturn, hrefPreservingReturnTo } from '../../../lib/navigationReturn';
import { prepareProfileHref } from '../../../lib/profileNavigation';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useRecentProfileSearches } from '../../../hooks/useRecentProfileSearches';
import { RecentProfileSearchList } from '../../../components/friends/RecentProfileSearchList';
import { UserSearchResult } from '../../../components/friends/UserSearchResult';
import {
  isTextSearch,
  normalizeSearchQuery,
  SEARCH_QUERY_LIMIT,
  type RecentProfileSearch,
} from '../../../lib/recentProfileSearches';

export default function AddFriendsScreen() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const navigationOrigin = useMemo(
    () => String(hrefPreservingReturnTo(pathname, returnTo)),
    [pathname, returnTo],
  );
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const trimmedQuery = normalizeSearchQuery(query);
  const debouncedQuery = useDebouncedValue(trimmedQuery, 250);
  const searchQuery = useSearchUsers(debouncedQuery);
  const { data: results, isLoading, isError, error } = searchQuery;
  const currentSearch = trimmedQuery.length >= 2 && debouncedQuery === trimmedQuery;
  const searchFailed = currentSearch && isError;
  const keepResults = !isError || canKeepQueryDataOnError(results, error);
  const currentProfile = useAuthStore((s) => s.profile);
  const { recents, record, recordQuery, remove, clear } = useRecentProfileSearches(
    currentProfile?.id,
  );
  useEffect(() => {
    setQuery('');
  }, [currentProfile?.id]);
  useEffect(() => {
    if (!currentSearch || isLoading || searchQuery.isFetching) return;
    // Record a settled search, including empty/failed results, not every keystroke.
    const timer = setTimeout(() => recordQuery(trimmedQuery), 750);
    return () => clearTimeout(timer);
  }, [currentSearch, isLoading, searchQuery.isFetching, recordQuery, trimmedQuery]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: colors.background,
        },
        header: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: Spacing.lg,
          paddingVertical: Spacing.md,
        },
        searchContainer: {
          paddingHorizontal: Spacing.md,
          marginBottom: Spacing.sm,
        },
        list: {
          padding: Spacing.md,
          gap: Spacing.sm,
        },
        centered: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        },
        empty: {
          alignItems: 'center',
          paddingTop: Spacing.xxl,
          gap: Spacing.md,
        },
      }),
    [colors.background],
  );

  const filteredResults = useMemo(
    () =>
      currentSearch && keepResults
        ? (results ?? []).filter((result) => result.id !== currentProfile?.id)
        : [],
    [currentProfile?.id, currentSearch, keepResults, results],
  );
  const openProfile = useCallback(
    (profile: RecentProfileSearch) => {
      Keyboard.dismiss();
      recordQuery(trimmedQuery);
      setQuery('');
      record(profile);
      const href = prepareProfileHref(profile.username, navigationOrigin, queryClient);
      if (href) router.push(href);
    },
    [navigationOrigin, record, recordQuery, router, trimmedQuery, queryClient],
  );

  return (
    <SafeAreaView
      edges={TAB_SCREEN_SAFE_AREA_EDGES}
      style={[styles.container, webScrollParentStyle]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            recordQuery(trimmedQuery);
            goBackToExplicitReturn(router, returnTo, '/(app)/friends' as Href);
          }}
          hitSlop={16}
        >
          <IconChevronLeft size={24} color={colors.textSecondary} />
        </TouchableOpacity>
        <Text variant="headingLarge">Find people</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.searchContainer}>
        <SearchField
          accessibilityLabel="Search people by name or username"
          placeholder="Search people…"
          value={query}
          maxLength={SEARCH_QUERY_LIMIT}
          onChangeText={(value) => {
            if (!value.trim()) recordQuery(trimmedQuery);
            setQuery(value);
          }}
          onSubmitEditing={() => {
            recordQuery(trimmedQuery);
            Keyboard.dismiss();
          }}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      {!trimmedQuery ? (
        <RecentProfileSearchList
          recents={recents}
          onSelect={(item) => {
            if (isTextSearch(item)) setQuery(item.query);
            else openProfile(item);
          }}
          onRemove={remove}
          onClear={clear}
        />
      ) : (
        <SkeletonSwap
          loading={trimmedQuery.length >= 2 && (debouncedQuery !== trimmedQuery || isLoading)}
          skeleton={<ListRowsSkeleton rows={4} label="Searching people" />}
        >
          <FlatList
            style={webScrollParentStyle}
            data={filteredResults}
            removeClippedSubviews={false}
            keyExtractor={(u) => u.id}
            contentContainerStyle={styles.list}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => <UserSearchResult user={item} onOpen={openProfile} />}
            ListHeaderComponent={
              searchQuery.isPaused ? <PausedReadFeedback paused subject="search results" /> : searchFailed ? (
                <ReadFailureFeedback
                  message={
                    filteredResults.length
                      ? 'Could not refresh people. Showing previous results.'
                      : 'Could not search people. Please try again.'
                  }
                  retrying={searchQuery.isFetching}
                  onRetry={() => void searchQuery.refetch({ cancelRefetch: false })}
                />
              ) : null
            }
            ListEmptyComponent={
              searchFailed || (trimmedQuery.length >= 2 && searchQuery.isPending) ? null : (
                <View style={styles.empty}>
                  <Text variant="body" color={colors.textSecondary}>
                    {trimmedQuery.length < 2
                      ? 'Keep typing to search'
                      : `No users found for "${trimmedQuery}"`}
                  </Text>
                </View>
              )
            }
          />
        </SkeletonSwap>
      )}
    </SafeAreaView>
  );
}
