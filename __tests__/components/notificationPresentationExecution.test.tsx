import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { FlatList, Modal, Platform, Text as NativeText } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { NotificationSheet } from '../../components/notifications/NotificationSheet';
import { NotificationActorRow } from '../../components/notifications/NotificationActorRow';
import { lightColors, darkColors } from '../../constants/theme';
import type { NotificationCenterItem } from '../../lib/notificationCenterTypes';
import type { FriendshipWithRequester, Profile, UserEvent } from '../../types/database';
import { ROUTES } from '../../lib/routes';
import { groupNotificationItems } from '../../lib/notificationGrouping';

let mockColors = lightColors;
const originalOS = Platform.OS;
const mockRouter = { push: jest.fn(), replace: jest.fn() };
const mockRespond = { mutateAsync: jest.fn().mockResolvedValue(undefined), isPending: false };
const mockCommand = jest.fn();
jest.mock('../../contexts/ThemeContext', () => ({ useTheme: () => ({ colors: mockColors }) }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/feed',
  useLocalSearchParams: () => ({}),
  useFocusEffect: jest.fn(),
}));
jest.mock('../../hooks/useFriendRequests', () => ({
  useRespondToFriendRequest: () => mockRespond,
}));
jest.mock('../../lib/commandGateway', () => ({
  executeCommand: (...args: unknown[]) => mockCommand(...args),
}));
jest.mock('../../lib/supabase', () => ({ supabase: {} }));
jest.mock('../../stores/useAuthStore', () => ({
  useAuthStore: { getState: () => ({ profile: { username: 'self' } }) },
}));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
const actor = {
  username: 'friend',
  display_name: 'A Friend',
  avatar_url: null,
  equipped_border_key: 'border_gold',
};
const base = { key: 'notification', sortAt: '2026-10-01T00:00:00Z' };
const items: NotificationCenterItem[] = [
  {
    ...base,
    kind: 'friend_accepted',
    friendship: { id: 'friendship', addressee: actor as Profile } as Extract<
      NotificationCenterItem,
      { kind: 'friend_accepted' }
    >['friendship'],
  },
  ...(['comment', 'comment_like', 'mention', 'comment_reply'] as const).map((kind) => ({
    ...base,
    kind,
    actor,
    post_id: 'post',
    comment_id: 'comment',
  })),
  {
    ...base,
    kind: 'comments_group', actors: [actor], count: 1, post_id: 'post', comment_id: 'comment',
    sources: [{ key: 'comment:comment', comment_id: 'comment', sortAt: base.sortAt }],
  },
  {
    ...base,
    kind: 'comment_likes_group',
    actors: [actor],
    count: 1,
    post_id: 'post',
    comment_id: 'comment',
  },
  {
    ...base,
    kind: 'reactions_group',
    actors: [actor],
    count: 2,
    emojis: ['🔥', '❤️'],
    post_id: 'post',
  },
  { ...base, kind: 'friend_activity_group', actors: [actor], count: 1, daily_event_id: 'event' },
  { ...base, kind: 'challenge', userEvent: { challenge: { title: 'Daily prompt' } } as UserEvent },
  {
    ...base,
    kind: 'badge_earned',
    categoryId: 'ideas',
    categoryName: 'Idea maker',
    categoryEmoji: null,
    tier: 'bronze',
  },
  {
    ...base,
    kind: 'suggestion_result',
    suggestionId: 'idea',
    body: 'Show the sunset',
    status: 'approved',
  },
  {
    ...base,
    kind: 'suggestion_result',
    suggestionId: 'idea',
    body: 'Long description '.repeat(6),
    status: 'rejected',
  },
  { ...base, kind: 'poll_vote', actor },
  {
    ...base,
    kind: 'moderation_notice',
    notice_id: 'notice',
    decision_id: 'decision',
    notice_kind: 'decision',
    title: 'Account notice',
    body: 'Review your account status',
  },
];
const request: NotificationCenterItem = {
  ...base,
  kind: 'friend_request',
  friendship: { id: 'friendship', requester: actor } as FriendshipWithRequester,
};
beforeEach(() => {
  Platform.OS = 'android';
  jest.clearAllMocks();
  jest.useFakeTimers();
  mockColors = lightColors;
  mockRespond.isPending = false;
  mockCommand.mockResolvedValue({ data: null, error: null });
});
afterEach(() => { jest.useRealTimers(); Platform.OS = originalOS; });

it('iOS waits for native inbox dismissal before opening the selected destination', () => {
  Platform.OS = 'ios';
  const seen = jest.fn();
  const props = { visible: true, onClose: jest.fn(), items: [items[0]], isLoading: false, onItemsVisible: seen };
  const ui = render(<NotificationSheet {...props} />);
  const viewable = ui.UNSAFE_getByType(FlatList).props.onViewableItemsChanged;
  act(() => ui.UNSAFE_getByType(NotificationActorRow).props.onPress());
  ui.rerender(<NotificationSheet {...props} visible={false} />);
  act(() => jest.advanceTimersByTime(100));
  expect(mockRouter.push).not.toHaveBeenCalled();
  act(() => ui.UNSAFE_getByType(Modal).props.onDismiss());
  act(() => jest.advanceTimersByTime(20));
  expect(mockRouter.push).toHaveBeenCalledTimes(1);
  act(() => viewable({ viewableItems: [{ item: items[0], isViewable: true }] }));
  expect(seen).not.toHaveBeenCalled();
});

describe.each(['light', 'dark'])('%s notification delivery UI', (mode) => {
  it.each([false, true])('renders one grouped comment card with existing navigation and dismissal (shared=%s)', shared => {
    const grouped = groupNotificationItems(['one', 'two', 'three'].map((name, index) => ({
      key: `comment:${index}`, kind: 'comment', post_id: 'p', comment_id: String(index),
      actor: { ...actor, username: name, display_name: name }, sortAt: base.sortAt, is_shared_post: shared,
    })));
    const dismiss = jest.fn();
    const visible = jest.fn();
    const ui = render(<NotificationSheet visible onClose={jest.fn()} items={grouped} isLoading={false}
      onDismissItem={dismiss} onItemsVisible={visible} />);
    expect(ui.UNSAFE_getAllByType(NotificationActorRow)).toHaveLength(1);
    expect(ui.getByText('three and 2 others')).toBeTruthy();
    expect(ui.getByText(shared ? "Commented on today's Doji" : 'Commented on your post')).toBeTruthy();
    act(() => ui.UNSAFE_getByType(FlatList).props.onViewableItemsChanged({ viewableItems: [{ item: grouped[0], isViewable: true }] }));
    expect(visible).toHaveBeenCalledWith(grouped);
    fireEvent.press(ui.getByText('Dismiss'));
    expect(dismiss).toHaveBeenCalledWith('comments_post:p');
  });
  beforeEach(() => {
    mockColors = mode === 'dark' ? darkColors : lightColors;
  });
  it.each(items.map((item) => [item.kind, item] as const))(
    'opens %s only after dismissing the sheet',
    (_, item) => {
      const close = jest.fn();
      const ui = render(
        <NotificationSheet visible onClose={close} items={[item]} isLoading={false} />,
      );
      const row = ui.UNSAFE_getByType(NotificationActorRow);
      act(() => row.props.onPress());
      expect(close).toHaveBeenCalledTimes(1);
      expect(mockRouter.push).not.toHaveBeenCalled();
      expect(mockRouter.replace).not.toHaveBeenCalled();
      ui.rerender(
        <NotificationSheet visible={false} onClose={close} items={[item]} isLoading={false} />,
      );
      act(() => jest.advanceTimersByTime(20));
      expect(mockRouter.push.mock.calls.length + mockRouter.replace.mock.calls.length).toBe(1);
      if (item.kind === 'moderation_notice')
        expect(mockCommand).toHaveBeenCalledWith('mark_moderation_notice_read', {
          p_notice_id: 'notice',
        });
      else expect(mockCommand).not.toHaveBeenCalled();
      if (item.kind === 'challenge')
        expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.challenge);
      if (item.kind === 'badge_earned' || item.kind === 'suggestion_result')
        expect(mockRouter.replace).toHaveBeenCalledWith(ROUTES.profile);
    },
  );
  it('accepts and declines exact friend requests without clearing actionable requests', async () => {
    const clear = jest.fn();
    const ui = render(
      <NotificationSheet
        visible
        onClose={jest.fn()}
        items={[request]}
        isLoading={false}
        onClearHistory={clear}
      />,
    );
    fireEvent.press(ui.getByText('Accept'));
    await act(async () => {});
    fireEvent.press(ui.getByText('Decline'));
    expect(mockRespond.mutateAsync.mock.calls).toEqual([
      [{ friendshipId: 'friendship', accept: true }],
      [{ friendshipId: 'friendship', accept: false }],
    ]);
    expect(ui.queryByText('Clear notifications')).toBeNull();
    mockRespond.isPending = true;
    ui.rerender(
      <NotificationSheet visible onClose={jest.fn()} items={[request]} isLoading={false} />,
    );
    fireEvent.press(ui.getAllByRole('button', { disabled: true })[0]);
    expect(mockRespond.mutateAsync).toHaveBeenCalledTimes(2);
  });
});

it('reports only viewable items using the current visibility callback', () => {
  const seen = jest.fn(),
    next = jest.fn();
  const uniqueItems = items.map((item, index) => ({ ...item, key: `${item.kind}:${index}` }));
  const props = { visible: true, onClose: jest.fn(), items: uniqueItems, isLoading: false };
  const ui = render(<NotificationSheet {...props} onItemsVisible={seen} />);
  fireEvent(ui.UNSAFE_getByType(FlatList), 'viewableItemsChanged', {
    viewableItems: [
      { isViewable: true, item: uniqueItems[0] },
      { isViewable: false, item: uniqueItems[1] },
      { isViewable: true, item: null },
    ],
  });
  expect(seen).toHaveBeenCalledWith([uniqueItems[0]]);
  ui.rerender(<NotificationSheet {...props} onItemsVisible={next} />);
  fireEvent(ui.UNSAFE_getByType(FlatList), 'viewableItemsChanged', { viewableItems: [] });
  expect(next).toHaveBeenCalledWith([]);
});
it('acknowledges updated sources of an already visible group but not offscreen or closed rows', () => {
  const seen = jest.fn();
  const group = items.find(item => item.kind === 'comments_group')!;
  const props = { visible: true, onClose: jest.fn(), items: [group], isLoading: false, onItemsVisible: seen };
  const ui = render(<NotificationSheet {...props} />);
  fireEvent(ui.UNSAFE_getByType(FlatList), 'viewableItemsChanged', { viewableItems: [{ isViewable: true, item: group }] });
  const fresh = { ...group, sortAt: '2026-11-16T02:00:00Z' };
  const offscreen = { ...group, key: 'comments_post:offscreen' };
  seen.mockClear();
  ui.rerender(<NotificationSheet {...props} items={[fresh, offscreen]} />);
  expect(seen).toHaveBeenCalledWith([fresh]);
  seen.mockClear();
  ui.rerender(<NotificationSheet {...props} visible={false} items={[fresh, offscreen]} />);
  ui.rerender(<NotificationSheet {...props} items={[fresh, offscreen]} />);
  expect(seen).not.toHaveBeenCalled();
});
it('distinguishes loading, empty, failed read and cached-refresh feedback', () => {
  const close = jest.fn(),
    retry = jest.fn();
  const props = { visible: true, onClose: close, items: [], isLoading: true };
  const ui = render(<NotificationSheet {...props} />);
  expect(ui.queryByText("You're all caught up")).toBeNull();
  ui.rerender(<NotificationSheet {...props} isLoading={false} />);
  expect(ui.getByText("You're all caught up")).toBeTruthy();
  ui.rerender(
    <NotificationSheet
      {...props}
      isLoading={false}
      readError={new Error('offline')}
      onRetryRead={retry}
    />,
  );
  expect(ui.getByText('Could not load notifications. Please try again.')).toBeTruthy();
  expect(ui.queryByText("You're all caught up")).toBeNull();
  fireEvent.press(ui.getByLabelText('Try loading again'));
  expect(retry).toHaveBeenCalled();
  ui.rerender(
    <NotificationSheet
      {...props}
      isLoading={false}
      items={[items[0]]}
      readError={new Error('offline')}
      onRetryRead={retry}
      isRefetching
    />,
  );
  expect(
    ui.getByText('Could not refresh notifications. Previously loaded activity is shown.'),
  ).toBeTruthy();
  fireEvent.press(ui.getByLabelText('Try loading again'));
  expect(retry).toHaveBeenCalledTimes(1);
  fireEvent.press(ui.getByLabelText('Close notifications'));
  fireEvent(ui.UNSAFE_getByType(Modal), 'requestClose');
  expect(close).toHaveBeenCalledTimes(2);
});
it.each([false, true])('handles clear-history failure=%s without losing feedback', async (fail) => {
  const clear = jest
    .fn()
    .mockImplementation(() => (fail ? Promise.reject(new Error('offline')) : Promise.resolve()));
  const props = {
    visible: true,
    onClose: jest.fn(),
    items: [items[0]],
    isLoading: false,
    onClearHistory: clear,
  };
  const ui = render(<NotificationSheet {...props} />);
  await act(async () => fireEvent.press(ui.getByText('Clear notifications')));
  expect(clear).toHaveBeenCalledTimes(1);
  expect(Boolean(ui.queryByText('Clearing notifications could not be confirmed. Check your connection before trying again.'))).toBe(fail);
  ui.rerender(<NotificationSheet {...props} isClearing />);
  fireEvent.press(ui.getByRole('button', { disabled: true }));
  expect(clear).toHaveBeenCalledTimes(1);
});
it.each([false, true])('handles swipe dismissal failure=%s with exact item key', async (fail) => {
  const dismiss = jest
    .fn()
    .mockImplementation(() => (fail ? Promise.reject(new Error('offline')) : Promise.resolve()));
  const ui = render(
    <NotificationSheet
      visible
      onClose={jest.fn()}
      items={[items[0]]}
      isLoading={false}
      onDismissItem={dismiss}
    />,
  );
  const actions = ui.UNSAFE_getByType(Swipeable).props.renderRightActions();
  const actionUI = render(actions);
  await act(async () => fireEvent.press(actionUI.getByText('Dismiss')));
  expect(dismiss).toHaveBeenCalledWith('notification');
  expect(Boolean(ui.queryByText('Dismissing this notification could not be confirmed. Check your connection before trying again.'))).toBe(fail);
});
it.each(['comment', 'comment_like', 'mention', 'comment_reply', 'poll_vote'] as const)(
  'opens %s actor separately from its destination',
  (kind) => {
    const item = items.find((item) => item.kind === kind)!;
    const close = jest.fn();
    const props = { visible: true, onClose: close, items: [item], isLoading: false };
    const ui = render(<NotificationSheet {...props} />);
    act(() => ui.UNSAFE_getByType(NotificationActorRow).props.onActorPress());
    expect(close).toHaveBeenCalled();
    ui.rerender(<NotificationSheet {...props} visible={false} />);
    act(() => jest.advanceTimersByTime(20));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  },
);
it('supports anonymous actors and custom leading/footer content accessibly', () => {
  const open = jest.fn();
  const ui = render(<NotificationActorRow title="Notice" body="Details" sortAt={base.sortAt} />);
  expect(ui.getByText('Notice')).toBeTruthy();
  expect(ui.queryByRole('button')).toBeNull();
  ui.rerender(
    <NotificationActorRow
      title="Notice"
      body="Details"
      sortAt={base.sortAt}
      actor={{ ...actor, username: '', display_name: '' }}
      onActorPress={open}
      onPress={open}
      accessibilityLabel="Open notice"
      footer={<NativeText>Footer</NativeText>}
    />,
  );
  fireEvent.press(ui.getByLabelText('Open profile'));
  fireEvent.press(ui.getByLabelText('Open notice'));
  expect(open).toHaveBeenCalledTimes(2);
  expect(ui.getByText('Footer')).toBeTruthy();
});
