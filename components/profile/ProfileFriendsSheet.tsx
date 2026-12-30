import { ReadLoading } from '../ui/ReadLoading';
import { useMemo, useCallback, useRef } from 'react';
import {
  useWindowDimensions,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Spacing, Radius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppColors } from '../../constants/theme';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import { Text } from '../ui/Text';
import { IconClose } from '../icons/Icons';
import { prepareProfileHref } from '../../lib/profileNavigation';
import { useNavigationOrigin } from '../../contexts/NavigationOriginContext';
import { useProfileFriendsPaged } from '../../hooks/useProfileFriendsPaged';
import { useDismissOnRouteBlur } from '../../hooks/useDismissOnRouteBlur';
import { AppSheetModal } from '../ui/AppSheetModal';
import { ListRowsSkeleton } from '../ui/LoadingSkeletons';
import { SkeletonSwap } from '../ui/SkeletonSwap';
import { PausedReadFeedback } from '../ui/PausedReadFeedback';
import { ReadFailureFeedback } from '../ui/ReadFailureFeedback';
import { canKeepQueryDataOnError } from '../../lib/queryDisplayState';

type Props = {
  visible: boolean;
  onClose: () => void;
  profileUserId: string;
  ownerDisplayName?: string | null;
};

const SHEET_HEIGHT_RATIO = 0.5;

export function ProfileFriendsSheet({ visible, onClose, profileUserId, ownerDisplayName }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const navigationOrigin = useNavigationOrigin();
  const pendingNavigationRef = useRef<null | (() => void)>(null);
  useDismissOnRouteBlur(visible, onClose);

  const friendsQuery = useProfileFriendsPaged(profileUserId, visible);
  const friends = useMemo(() => friendsQuery.error && !canKeepQueryDataOnError(friendsQuery.data, friendsQuery.error)
    ? [] : friendsQuery.data?.pages.flat() ?? [], [friendsQuery.data, friendsQuery.error]);
  const { isPending, fetchNextPage, hasNextPage, isFetchingNextPage } = friendsQuery;

  const { height: winH } = useWindowDimensions();
  const sheetHeight = winH * SHEET_HEIGHT_RATIO;

  const styles = useMemo(
    () => createStyles(colors, insets.bottom, sheetHeight),
    [colors, insets.bottom, sheetHeight],
  );

  const openMember = useCallback(
    (username: string) => {
      Haptics.selectionAsync();
      const href = prepareProfileHref(username, navigationOrigin);
      if (!href) return;
      pendingNavigationRef.current = () => router.push(href);
      onClose();
    },
    [onClose, navigationOrigin, router],
  );

  const finishDismiss = useCallback(() => {
    const action = pendingNavigationRef.current;
    pendingNavigationRef.current = null;
    action?.();
  }, []);

  return (
    <AppSheetModal
      visible={visible}
      onClose={onClose}
      onDismiss={finishDismiss}
      sheetStyle={styles.sheet}
      dismissLabel="Close"
    >
      <View style={styles.handle} />
      <View style={styles.header}>
        <Text variant="headingMedium" numberOfLines={1} style={{ flex: 1 }}>
          {ownerDisplayName ? `${ownerDisplayName}'s friends` : 'Friends'}
        </Text>
        <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityLabel="Close">
          <IconClose size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <PausedReadFeedback paused={friendsQuery.isPaused} subject="friends" />
      {friendsQuery.isError ? <ReadFailureFeedback message="Could not load friends. Please try again."
        retrying={friendsQuery.isFetching} onRetry={() => void (friendsQuery.isFetchNextPageError
          ? fetchNextPage({ cancelRefetch: false }) : friendsQuery.refetch({ cancelRefetch: false }))} /> : null}
      <SkeletonSwap
        loading={isPending && !friendsQuery.isPaused && friends.length === 0}
        skeleton={<ListRowsSkeleton rows={4} label="Loading friends" />}
      >
        <FlatList
          data={friends}
          removeClippedSubviews={false}
          keyExtractor={(row) => row.friend_id}
          contentContainerStyle={styles.list}
          keyboardDismissMode="on-drag"
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage && !friendsQuery.isError) void fetchNextPage();
          }}
          onEndReachedThreshold={0.35}
          ListFooterComponent={
            isFetchingNextPage ? <ReadLoading color={colors.textSecondary} /> : null
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.row}
              onPress={() => openMember(item.username)}
              activeOpacity={0.8}
            >
              <ProfileAvatar profile={item} size={44} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="headingMedium">{item.display_name}</Text>
                <Text variant="bodySmall" color={colors.textSecondary}>
                  @{item.username}
                </Text>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            isPending || friendsQuery.isError ? null : <View style={styles.centered}>
              <Text variant="body" color={colors.textSecondary}>
                No friends yet
              </Text>
            </View>
          }
        />
      </SkeletonSwap>
    </AppSheetModal>
  );
}

function createStyles(colors: AppColors, bottomInset: number, sheetHeight: number) {
  return StyleSheet.create({
    sheet: {
      height: sheetHeight,
      backgroundColor: colors.background,
      borderTopLeftRadius: Radius.xl,
      borderTopRightRadius: Radius.xl,
      paddingBottom: bottomInset + Spacing.md,
    },
    handle: {
      alignSelf: 'center',
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      marginTop: Spacing.sm,
      marginBottom: Spacing.sm,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: Spacing.lg,
      paddingBottom: Spacing.sm,
      gap: Spacing.sm,
    },
    list: {
      paddingHorizontal: Spacing.md,
      paddingBottom: Spacing.lg,
      gap: Spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.md,
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.sm,
      borderRadius: Radius.md,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: Spacing.xl,
    },
  });
}
