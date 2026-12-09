import React, { useCallback, useRef, useState } from 'react';
import { View, FlatList, TouchableOpacity, Modal, Platform, type ViewToken } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView, Swipeable } from 'react-native-gesture-handler';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Spacing } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { Text } from '../ui/Text';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { IconBell, IconClose, IconCheck, IconShield } from '../icons/Icons';
import { AvatarStack } from '../ui/AvatarStack';
import { ReactionIconRow } from '../ui/ReactionIconRow';
import { NotificationActorRow } from './NotificationActorRow';
import { FriendActivityNotificationCard } from './FriendActivityNotificationCard';
import { NotificationListSkeleton } from './NotificationListSkeleton';
import { SkeletonSwap } from '../ui/SkeletonSwap';
import { CategoryBadgeIcon } from '../icons/BadgeIcons';
import type { NotificationCenterItem } from '../../hooks/useNotificationCenter';
import { FriendRequestActions } from '../friends/FriendRequestActions';
import {
  friendRequestCopy,
  friendAcceptedCopy,
  reactionActorsLine,
  commentActivityCopy,
  challengeCopy,
  notificationActorName,
  notificationActorHandle,
} from '../../lib/notificationCopy';
import { navigateToFeedPost, ROUTES, safeReplace } from '../../lib/routes';
import { normalizeUsernameInput } from '../../hooks/useUsernameAvailability';
import { prepareProfileHref } from '../../lib/profileNavigation';
import { useDismissOnRouteBlur } from '../../hooks/useDismissOnRouteBlur';
import { useNotificationPresentation } from '../../hooks/useNotificationPresentation';
import { useNavigationOrigin } from '../../contexts/NavigationOriginContext';
import { hrefWithReturnTo } from '../../lib/navigationReturn';
import { CommentLikeGroupNotificationCard } from './CommentLikeGroupNotificationCard';
import { useNotificationSheetStyles } from './useNotificationSheetStyles';
import { executeCommand } from '../../lib/commandGateway';
import { ReadFailureFeedback } from '../ui/ReadFailureFeedback';
import { PausedReadFeedback } from '../ui/PausedReadFeedback';
type Props = {
  visible: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
  isLoading: boolean;
  isPaused?: boolean;
  isClearing?: boolean;
  readError?: unknown;
  isRefetching?: boolean;
  onRetryRead?: () => void;
  onDismissItem?: (key: string) => void | Promise<void>;
  onClearHistory?: () => void | Promise<void>;
  onItemsVisible?: (items: readonly NotificationCenterItem[]) => void;
};
export function NotificationSheet({
  visible,
  onClose,
  items,
  isLoading,
  isPaused,
  isClearing = false,
  readError,
  isRefetching = false,
  onRetryRead,
  onDismissItem,
  onClearHistory,
  onItemsVisible,
}: Props) {
  const router = useRouter();
  const navigationOrigin = useNavigationOrigin();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // A native full-screen Modal is hosted in a separate iOS window. The native
  // SafeAreaView inside that window can briefly report zero, placing this
  // header underneath the status bar. Read the provider's current insets before
  // entering the modal and retain the launch metrics as a cold-open fallback.
  const modalTopInset = Math.max(insets.top, initialWindowMetrics?.insets.top ?? 0);
  const modalBottomInset = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);
  const [actionError, setActionError] = useState('');
  const styles = useNotificationSheetStyles();
  const pendingActionRef = useRef<(() => void) | null>(null);
  const onItemsVisibleRef = useRef(onItemsVisible);
  onItemsVisibleRef.current = onItemsVisible;
  const visibleKeysRef = useRef(new Set<string>());
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const handleViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<NotificationCenterItem>[] }) => {
      if (!visibleRef.current) return;
      const shown = viewableItems.filter((token) => token.isViewable && token.item).map((token) => token.item);
      visibleKeysRef.current = new Set(shown.map(item => item.key));
      onItemsVisibleRef.current?.(shown);
    },
  ).current;
  React.useEffect(() => {
    if (!visible) { visibleKeysRef.current.clear(); return; }
    // A visible group's sources can change without FlatList changing its keys.
    const shown = items.filter(item => visibleKeysRef.current.has(item.key));
    if (shown.length) onItemsVisibleRef.current?.(shown);
  }, [items, visible]);
  const attentionViewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const swipeableRefs = useRef<Map<string, Swipeable | null>>(new Map());
  useDismissOnRouteBlur(visible, onClose);
  const finishNotificationDismissal = useNotificationPresentation(visible, onClose);
  const dismissThen = useCallback(
    (action: () => void) => {
      pendingActionRef.current = action;
      onClose();
    },
    [onClose],
  );

  const finishDismiss = useCallback(() => {
    swipeableRefs.current.forEach((ref) => ref?.close());
    swipeableRefs.current.clear();
    setActionError('');
    finishNotificationDismissal();
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (action) requestAnimationFrame(action);
  }, [finishNotificationDismissal]);

  const wasVisibleRef = useRef(visible);
  React.useEffect(() => {
    if (wasVisibleRef.current && !visible && Platform.OS !== 'ios') finishDismiss();
    wasVisibleRef.current = visible;
  }, [finishDismiss, visible]);
  const openFeedPost = useCallback(
    (postId: string, openComments = false, mentionCommentId?: string) => {
      Haptics.selectionAsync();
      dismissThen(() =>
        navigateToFeedPost(router, postId, {
          openComments,
          mentionCommentId,
        }),
      );
    },
    [dismissThen, router],
  );

  const openProfile = useCallback(
    (username: string | undefined) => {
      const handle = username ? normalizeUsernameInput(username) : '';
      if (!handle) return;
      Haptics.selectionAsync();
      const href = prepareProfileHref(handle, navigationOrigin);
      if (href) dismissThen(() => router.push(href));
    },
    [dismissThen, router, navigationOrigin],
  );
  const clearAll = useCallback(async () => {
    setActionError('');
    try {
      await onClearHistory?.();
    } catch {
      setActionError('Clearing notifications could not be confirmed. Check your connection before trying again.');
    }
  }, [onClearHistory]);

  const renderRightActions = useCallback(
    (key: string) => (
      <TouchableOpacity
        style={styles.dismissAction}
        onPress={async () => {
          swipeableRefs.current.get(key)?.close();
          setActionError('');
          try {
            await onDismissItem?.(key);
          } catch {
            setActionError('Dismissing this notification could not be confirmed. Check your connection before trying again.');
          }
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.dismissActionText}>Dismiss</Text>
      </TouchableOpacity>
    ),
    [onDismissItem, styles.dismissAction, styles.dismissActionText],
  );

  const renderItem = useCallback(
    ({ item }: { item: NotificationCenterItem }) => {
      let card: React.ReactNode;

      switch (item.kind) {
        case 'friend_request': {
          const requester = item.friendship.requester;
          const copy = friendRequestCopy(requester);
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                actor={requester}
                title={copy.title}
                body={copy.body}
                sortAt={item.sortAt}
                footer={
                  <FriendRequestActions key={item.friendship.id} friendshipId={item.friendship.id}
                    name={requester?.display_name ?? requester?.username ?? 'this user'} />
                }
              />
            </Card>
          );
          break;
        }
        case 'friend_accepted': {
          const addressee = item.friendship.addressee;
          const copy = friendAcceptedCopy(addressee);
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                actor={addressee}
                title={copy.title}
                body={copy.body}
                sortAt={item.sortAt}
                onPress={() => openProfile(notificationActorHandle(addressee))}
              />
            </Card>
          );
          break;
        }
        case 'comment': {
          const copy = commentActivityCopy(item.actor, item.is_shared_post);
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                actor={item.actor ?? undefined}
                onActorPress={() => openProfile(notificationActorHandle(item.actor))}
                title={copy.title}
                body={copy.body}
                sortAt={item.sortAt}
                onPress={() => openFeedPost(item.post_id, true, item.comment_id)}
              />
            </Card>
          );
          break;
        }
        case 'comment_like': {
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                actor={item.actor ?? undefined}
                onActorPress={() => openProfile(notificationActorHandle(item.actor))}
                title={notificationActorName(item.actor)}
                body="Liked your comment"
                sortAt={item.sortAt}
                onPress={() => openFeedPost(item.post_id, true, item.comment_id)}
              />
            </Card>
          );
          break;
        }
        case 'comments_group':
        case 'comment_likes_group': {
          card = (
            <CommentLikeGroupNotificationCard
              item={item}
              style={styles.card}
              onPress={() => openFeedPost(item.post_id, true, item.comment_id)}
            />
          );
          break;
        }
        case 'mention': {
          const copy = {
            title: notificationActorName(item.actor),
            body: 'Mentioned you in a comment',
          };
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                actor={item.actor ?? undefined}
                onActorPress={() => openProfile(notificationActorHandle(item.actor))}
                title={copy.title}
                body={copy.body}
                sortAt={item.sortAt}
                onPress={() => openFeedPost(item.post_id, true, item.comment_id)}
              />
            </Card>
          );
          break;
        }
        case 'reactions_group': {
          const shown = item.actors.slice(0, 3);
          const copy = reactionActorsLine(item.actors, item.is_shared_post);
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                title={copy.title}
                body={copy.body}
                sortAt={item.sortAt}
                onPress={() => openFeedPost(item.post_id)}
                leading={
                  <AvatarStack
                    users={shown.map((a) => ({
                      avatar_url: a.avatar_url,
                      username: a.username ?? undefined,
                      equipped_border_key: a.equipped_border_key,
                    }))}
                    size={36}
                    max={3}
                    borderColor={colors.surface}
                  />
                }
                footer={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                    <ReactionIconRow emojis={item.emojis} colors={colors} size={15} />
                    <Text variant="micro" color={colors.textTertiary}>
                      {item.count} reaction{item.count === 1 ? '' : 's'}
                    </Text>
                  </View>
                }
              />
            </Card>
          );
          break;
        }
        case 'friend_activity_group': {
          card = (
            <FriendActivityNotificationCard
              item={item}
              onPress={() => {
                Haptics.selectionAsync();
                dismissThen(() => safeReplace(router, ROUTES.feed));
              }}
            />
          );
          break;
        }
        case 'challenge': {
          const copy = challengeCopy(item.userEvent.challenge?.title);
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                title={copy.title}
                body={copy.body}
                sortAt={item.sortAt}
                onPress={() => {
                  Haptics.selectionAsync();
                  dismissThen(() => safeReplace(router, ROUTES.challenge));
                }}
                leading={
                  <View style={styles.challengeLeading}>
                    <IconBell size={22} color={colors.primary} />
                  </View>
                }
              />
            </Card>
          );
          break;
        }
        case 'badge_earned': {
          const tierLabel = item.tier.charAt(0).toUpperCase() + item.tier.slice(1);
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                title="Badge unlocked!"
                body={`${item.categoryName} — ${tierLabel}`}
                sortAt={item.sortAt}
                onPress={() => dismissThen(() => safeReplace(router, ROUTES.profile))}
                leading={
                  <View style={styles.badgeLeading}>
                    <CategoryBadgeIcon
                      categoryId={item.categoryId}
                      size={22}
                      color={colors.primary}
                    />
                  </View>
                }
              />
            </Card>
          );
          break;
        }
        case 'suggestion_result': {
          const approved = item.status === 'approved';
          const truncated =
            item.body.length > 60 ? `${item.body.slice(0, 60).trimEnd()}…` : item.body;
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                title={
                  approved ? 'Challenge suggestion approved!' : 'Challenge suggestion reviewed'
                }
                body={truncated}
                sortAt={item.sortAt}
                onPress={() => dismissThen(() => safeReplace(router, ROUTES.profile))}
                leading={
                  <View
                    style={
                      approved ? styles.suggestionApprovedLeading : styles.suggestionRejectedLeading
                    }
                  >
                    <IconCheck size={22} color={approved ? colors.success : colors.textSecondary} />
                  </View>
                }
              />
            </Card>
          );
          break;
        }
        case 'comment_reply': {
          const copy = {
            title: notificationActorName(item.actor),
            body: 'Replied to your comment',
          };
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                actor={item.actor ?? undefined}
                onActorPress={() => openProfile(notificationActorHandle(item.actor))}
                title={copy.title}
                body={copy.body}
                sortAt={item.sortAt}
                onPress={() => openFeedPost(item.post_id, true, item.comment_id)}
              />
            </Card>
          );
          break;
        }
        case 'poll_vote': {
          const copy = {
            title: notificationActorName(item.actor),
            body: "Voted on today's poll",
          };
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                actor={item.actor ?? undefined}
                onActorPress={() => openProfile(notificationActorHandle(item.actor))}
                title={copy.title}
                body={copy.body}
                sortAt={item.sortAt}
                onPress={() => {
                  Haptics.selectionAsync();
                  dismissThen(() => safeReplace(router, ROUTES.feed));
                }}
              />
            </Card>
          );
          break;
        }
        case 'moderation_notice': {
          card = (
            <Card style={styles.card} elevated padded={false}>
              <NotificationActorRow
                title={item.title}
                body={item.body}
                 sortAt={item.sortAt}
                 onPress={() => {
                   void Haptics.selectionAsync();
                   void executeCommand('mark_moderation_notice_read', {
                     p_notice_id: item.notice_id,
                   });
                   dismissThen(() => router.push(
                     hrefWithReturnTo('/(app)/profile/account-status', navigationOrigin),
                  ));
                }}
                leading={
                  <View style={styles.challengeLeading}>
                    <IconShield size={22} color={colors.primary} />
                  </View>
                }
              />
            </Card>
          );
          break;
        }
        default:
          return null;
      }

      return (
        <Swipeable
          ref={(ref) => {
            swipeableRefs.current.set(item.key, ref);
          }}
          renderRightActions={() => renderRightActions(item.key)}
          friction={2}
          rightThreshold={40}
          overshootRight={false}
        >
          {card}
        </Swipeable>
      );
    },
    [
      colors,
      openProfile,
      openFeedPost,
      dismissThen,
      navigationOrigin,
      router,
      renderRightActions,
      styles.card,
      styles.challengeLeading,
      styles.badgeLeading,
      styles.suggestionApprovedLeading,
      styles.suggestionRejectedLeading,
    ],
  );
  // iOS owns native dismissal acknowledgement even after visible becomes false.
  if (!visible && Platform.OS !== 'ios') return null;

  return (
    <Modal
      // Close atomically; native page sheets keep intercepting touches while
      // iOS finishes their dismissal animation.
      visible={visible}
      animationType="none"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
      onDismiss={Platform.OS === 'ios' ? finishDismiss : undefined}
    >
      <GestureHandlerRootView style={styles.flex} unstable_forceActive>
        <View style={[styles.flex, { paddingTop: modalTopInset, paddingBottom: modalBottomInset }]}>
          <View style={styles.header}>
            <Text variant="headingLarge">Notifications</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={8}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Close notifications"
            >
              <IconClose size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <SkeletonSwap
            loading={visible && isLoading && items.length === 0}
            skeleton={<NotificationListSkeleton />}
          >
            <FlatList
              data={items}
              removeClippedSubviews={false}
              keyExtractor={(i) => i.key}
              contentContainerStyle={styles.list}
              renderItem={renderItem}
              onViewableItemsChanged={handleViewableItemsChanged}
              viewabilityConfig={attentionViewabilityConfig}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={isPaused ? <PausedReadFeedback paused subject="notifications" /> : readError && onRetryRead ? (
                <ReadFailureFeedback
                  message={items.length ? 'Could not refresh notifications. Previously loaded activity is shown.' : 'Could not load notifications. Please try again.'}
                  retrying={isRefetching} onRetry={onRetryRead} />
              ) : null}
              ListEmptyComponent={
                readError || isPaused || isLoading ? null : <View style={styles.empty}>
                  <IconBell size={44} color={colors.textTertiary} />
                  <Text variant="headingMedium">{"You're all caught up"}</Text>
                  <Text variant="bodySmall" color={colors.textSecondary} style={styles.emptySub}>
                    Friend requests, reactions, badge unlocks, and today&apos;s challenge show up
                    here.
                  </Text>
                </View>
              }
            />
          </SkeletonSwap>

          <View style={styles.footer}>
            {actionError ? (
              <Text variant="micro" color={colors.error} style={{ textAlign: 'center' }}>
                {actionError}
              </Text>
            ) : null}
            {onClearHistory && items.some((item) => item.kind !== 'friend_request') ? (
              <Button
                onPress={() => void clearAll()}
                variant="ghost"
                size="sm"
                loading={isClearing}
                loadingLabel="Clearing notifications…"
                fullWidth
              >
                Clear notifications
              </Button>
            ) : null}
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
