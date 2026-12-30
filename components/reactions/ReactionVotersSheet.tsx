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
import { useQueryClient } from '@tanstack/react-query';
import { Spacing, Radius } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { Text } from '../ui/Text';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { IconClose, REACTION_CONTROLS, ReactionIcon } from '../icons/Icons';
import { reactionEmojiIconColors } from '../../lib/reactionColors';
import { normalizeReactionEmoji } from '../../lib/reactionEmoji';
import { getEquippedBorder } from '../../lib/cosmetics';
import { prepareProfileHref } from '../../lib/profileNavigation';
import { useNavigationOrigin } from '../../contexts/NavigationOriginContext';
import { usePostReactions } from '../../hooks/useFeed';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSendFriendRequest } from '../../hooks/useProfile';
import { scheduleQueryInvalidation } from '../../lib/queryInvalidationBatcher';
import type { FeedAudience } from '../../lib/feedAudience';
import type { Reaction, ReactionEmoji } from '../../types/database';
import { useDismissOnRouteBlur } from '../../hooks/useDismissOnRouteBlur';
import { AppSheetModal } from '../ui/AppSheetModal';
import { ListRowsSkeleton } from '../ui/LoadingSkeletons';
import { SkeletonSwap } from '../ui/SkeletonSwap';
import { InlineFeedback } from '../ui/InlineFeedback';
import { actionFailureMessage } from '../../lib/actionFeedback';
import { ReadFailureFeedback } from '../ui/ReadFailureFeedback';
import { PausedReadFeedback } from '../ui/PausedReadFeedback';
import { canKeepQueryDataOnError } from '../../lib/queryDisplayState';

type Props = {
  visible: boolean;
  postId: string;
  emojiFilter?: ReactionEmoji | null;
  feedAudience?: FeedAudience;
  onClose: () => void;
};

function reactionLabel(emoji: ReactionEmoji): string {
  const key = normalizeReactionEmoji(emoji) ?? emoji;
  return REACTION_CONTROLS.find((r) => r.emoji === key)?.label ?? emoji;
}

export function ReactionVotersSheet({
  visible,
  postId,
  emojiFilter,
  feedAudience = 'everyone',
  onClose,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const navigationOrigin = useNavigationOrigin();
  const pendingNavigationRef = useRef<null | (() => void)>(null);
  const userId = useAuthStore((s) => s.session?.user?.id);
  useDismissOnRouteBlur(visible, onClose);

  const sendRequest = useSendFriendRequest();
  const queryClient = useQueryClient();

  const read = usePostReactions(
    visible ? postId : '',
    feedAudience,
  );
  const { data, isPending, isFetchingNextPage, fetchNextPage, hasNextPage } = read;

  const allReactions = useMemo(
    () => read.error && !canKeepQueryDataOnError(data, read.error) ? [] : (data?.pages ?? []).flatMap((page) => page),
    [data, read.error],
  );

  const reactions = useMemo(() => {
    if (!emojiFilter) return allReactions;
    return allReactions.filter((r) => {
      if (!emojiFilter) return true;
      const normalized = normalizeReactionEmoji(r.emoji);
      const filter = normalizeReactionEmoji(emojiFilter) ?? emojiFilter;
      return normalized === filter || r.emoji === emojiFilter;
    });
  }, [allReactions, emojiFilter]);

  const { height: winH } = useWindowDimensions();

  const handleClose = useCallback(() => {
    Haptics.selectionAsync();
    onClose();
  }, [onClose]);

  const openProfile = useCallback(
    (username: string | undefined) => {
      if (!username) return;
      Haptics.selectionAsync();
      const href = prepareProfileHref(username, navigationOrigin, queryClient);
      if (!href) return;
      pendingNavigationRef.current = () => router.push(href);
      handleClose();
    },
    [handleClose, navigationOrigin, router, queryClient],
  );

  const finishDismiss = useCallback(() => {
    const action = pendingNavigationRef.current;
    pendingNavigationRef.current = null;
    action?.();
  }, []);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        sheet: {
          height: winH * 0.5,
          backgroundColor: colors.surface,
          borderTopLeftRadius: Radius.lg,
          borderTopRightRadius: Radius.lg,
          paddingTop: Spacing.sm,
          borderWidth: StyleSheet.hairlineWidth,
          borderBottomWidth: 0,
          borderColor: colors.border,
        },
        grab: {
          alignSelf: 'center',
          width: 42,
          height: 5,
          borderRadius: 3,
          backgroundColor: colors.textTertiary,
          opacity: 0.4,
          marginBottom: Spacing.sm,
        },
        headRow: {
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: Spacing.md,
          paddingBottom: Spacing.sm,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.hairline,
        },
        title: { flex: 1 },
        closeHit: { padding: Spacing.xs },
        row: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: Spacing.sm,
          paddingHorizontal: Spacing.md,
          paddingVertical: Spacing.sm + 2,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.hairline,
        },
        rowBody: { flex: 1, minWidth: 0 },
        emojiBadge: {
          width: 28,
          alignItems: 'center',
          justifyContent: 'center',
        },
        addBtn: {
          marginLeft: Spacing.xs,
        },
        centered: {
          padding: Spacing.xl,
          alignItems: 'center',
        },
        footer: {
          paddingVertical: Spacing.sm,
          alignItems: 'center',
        },
      }),
    [colors, winH],
  );

  const title = emojiFilter
    ? `Reacted with ${reactionLabel(emojiFilter)}`
    : 'Reactions';
  const countLabel = `${reactions.length}${hasNextPage ? '+' : ''}`;
  const scopedTitle = `${title} · ${countLabel}`;

  const renderItem = useCallback(
    ({ item }: { item: Reaction }) => {
      const username = item.profile?.username ?? 'unknown';
      const tints = reactionEmojiIconColors(colors);
      const isMe = item.user_id === userId;
      const isFriend = item.friendship_status === 'friends';
      const isPending = item.friendship_status === 'pending_out';
      const canAdd = !isMe && !isFriend;

      return (
        <TouchableOpacity
          style={styles.row}
          onPress={() => openProfile(item.profile?.username)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`@${username}`}
        >
          {(() => {
            const border = getEquippedBorder(item.profile);
            return (
              <Avatar
                uri={item.profile?.avatar_url}
                username={username}
                size={40}
                borderColor={border?.color}
                borderWidth={border?.width}
              />
            );
          })()}
          <View style={styles.rowBody}>
            <Text variant="body" numberOfLines={1} style={{ fontWeight: '600' }}>
              @{username}
            </Text>
          </View>
          {canAdd ? (
            <Button
              size="sm"
              variant={isPending ? 'ghost' : 'primary'}
              style={styles.addBtn}
              disabled={isPending || sendRequest.isPending}
              loading={sendRequest.isPending && sendRequest.variables?.addresseeId === item.user_id}
              loadingLabel="Sending request…"
              onPress={() => {
                if (isPending || sendRequest.isPending || !item.user_id) return;
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                sendRequest.mutate({ addresseeId: item.user_id }, {
                  onSuccess: () => {
                    scheduleQueryInvalidation(queryClient, ['reactions', 'friendship']);
                  },
                });
              }}
            >
              {isPending ? 'Pending' : '+ Friend'}
            </Button>
          ) : (
            <View style={styles.emojiBadge}>
              <ReactionIcon
                emoji={item.emoji}
                size={20}
                color={tints[item.emoji] ?? colors.textSecondary}
                filled
              />
            </View>
          )}
        </TouchableOpacity>
      );
    },
    [colors, openProfile, queryClient, sendRequest, styles.addBtn, styles.emojiBadge, styles.row, styles.rowBody, userId],
  );

  return (
    <AppSheetModal
      visible={visible}
      onClose={handleClose}
      onDismiss={finishDismiss}
      sheetStyle={[styles.sheet, { paddingBottom: insets.bottom + Spacing.sm }]}
    >
          <View style={styles.grab} />
          <View style={styles.headRow}>
            <Text variant="headingMedium" numberOfLines={1} style={styles.title}>
              {scopedTitle}
            </Text>
            <TouchableOpacity
              onPress={handleClose}
              hitSlop={12}
              style={styles.closeHit}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <IconClose size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {sendRequest.isError ? <InlineFeedback message={actionFailureMessage('Friend request', sendRequest.error)} /> : null}
          <PausedReadFeedback paused={read.isPaused} subject="reactions" />
          {read.isError ? <ReadFailureFeedback message={reactions.length ? 'Could not refresh reactions. Showing previously loaded reactions.' : 'Could not load reactions.'}
            retrying={read.isFetching} onRetry={() => void (read.isFetchNextPageError ? fetchNextPage({ cancelRefetch: false }) : read.refetch({ cancelRefetch: false }))} /> : null}
          <SkeletonSwap
            loading={isPending && !read.isPaused}
            skeleton={<ListRowsSkeleton rows={4} label="Loading reactions" />}
          >
            {reactions.length === 0 && (read.isError || read.isPaused) ? null : reactions.length === 0 ? (
              <View style={styles.centered}>
                <Text variant="body" color={colors.textSecondary}>
                  {feedAudience === 'friends' ? 'No reactions from friends yet.' : 'No reactions yet.'}
                </Text>
              </View>
            ) : (
              <FlatList
                data={reactions}
                removeClippedSubviews={false}
                keyExtractor={(item) => item.id}
                renderItem={renderItem}
                onEndReached={() => {
                  if (hasNextPage && !isFetchingNextPage && !read.isFetching && !read.isError && !read.isPaused) void fetchNextPage();
                }}
                onEndReachedThreshold={0.4}
                ListFooterComponent={
                  isFetchingNextPage ? (
                    <View style={styles.footer}>
                      <ReadLoading color={colors.textSecondary} size="small" />
                    </View>
                  ) : null
                }
              />
            )}
          </SkeletonSwap>
    </AppSheetModal>
  );
}
