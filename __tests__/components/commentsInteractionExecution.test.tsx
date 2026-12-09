import React from 'react';
import 'react-native-gesture-handler/jestSetup';
import { act, fireEvent, render } from '@testing-library/react-native';
import { FlatList, Keyboard, Modal, Platform, StyleSheet } from 'react-native';
import * as time from '../../utils/time';
import { GestureDetector } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PostCommentsThread } from '../../components/feed/PostCommentsThread';
import { PostCommentsSheet } from '../../components/feed/PostCommentsSheet';
import { CommentLikesSheet } from '../../components/feed/CommentLikesSheet';
import { KeyboardToolbarProvider } from '../../contexts/KeyboardToolbarContext';
import { AppKeyboardViewport } from '../../components/ui/AppKeyboardViewport';
import type { CommentWithMeta } from '../../hooks/useComments';
import type { CommentLikeRow } from '../../hooks/useCommentLikes';

const mockRouter = { push: jest.fn() };
let mockInlinePaging = false;
let mockInlineReadable = true;
const mockInlineProps = jest.fn();
jest.mock('../../lib/inlineCommentFeature', () => ({ inlineCommentPagingEnabled: () => mockInlinePaging }));
jest.mock('../../components/comments/InlineCommentList', () => ({
  InlineCommentList: (props: {
    onAvailability: (value: boolean) => void;
    renderComment: (row: CommentWithMeta, reply: boolean) => React.ReactElement;
  }) => {
    mockInlineProps(props);
    const React = require('react');
    require('react').useEffect(() => props.onAvailability(mockInlineReadable), [props.onAvailability, mockInlineReadable]);
    return mockComments.data?.pages.flat().map(row =>
      <React.Fragment key={row.id}>{props.renderComment(row, !!row.parent_id)}</React.Fragment>) ?? null;
  },
}));
const mockDialog = jest.fn();
const mockReport = jest.fn();
const mockAuth = { session: { user: { id: 'self' } } as { user: { id: string } } | null };
const mutation = () => ({ mutate: jest.fn(), mutateAsync: jest.fn().mockResolvedValue(undefined), isPending: false,
  uncertain: false, pendingInput: undefined as { postId: string; commentId: string; body: string } | undefined, error: null as unknown });
const mockAdd = mutation(),
  mockEdit = mutation(),
  mockDelete = mutation(),
  mockLike = mutation(),
  mockDisable = mutation(),
  mockFriend = mutation();
const mockComments = {
  data: undefined as { pages: CommentWithMeta[][] } | undefined,
  isLoading: false,
  isError: false,
  error: null as unknown,
  hasNextPage: false,
  isFetchingNextPage: false,
  isFetching: false,
  isFetchNextPageError: false,
  isRefetching: false,
  fetchNextPage: jest.fn().mockResolvedValue(undefined),
  refetch: jest.fn(),
};
const mockLikes = {
  data: undefined as { pages: CommentLikeRow[][] } | undefined,
  isPending: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: jest.fn(),
};
jest.mock('../../contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: require('../../constants/theme').lightColors }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-keyboard-controller', () =>
  require('react-native-keyboard-controller/jest'),
);
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/feed',
  useLocalSearchParams: () => ({}),
  useFocusEffect: jest.fn(),
}));
jest.mock('../../contexts/DialogContext', () => ({
  useAppDialog: () => ({ showDialog: mockDialog }),
}));
jest.mock('../../contexts/ReportFlowContext', () => ({ useReportFlow: () => mockReport }));
jest.mock('../../stores/useAuthStore', () => ({
  useAuthStore: Object.assign((selector: (s: typeof mockAuth) => unknown) => selector(mockAuth), {
    getState: () => mockAuth,
  }),
  captureProfileAccount: () => {
    const userId = mockAuth.session?.user.id;
    return { userId, isCurrent: () => mockAuth.session?.user.id === userId };
  },
}));
jest.mock('../../hooks/useComments', () => ({
  useComments: () => mockComments,
  useAddComment: () => mockAdd,
  useEditComment: () => mockEdit,
  useDeleteComment: () => mockDelete,
  useToggleCommentLike: () => mockLike,
  useToggleCommentsDisabled: () => mockDisable,
  useMentionSearch: () => ({
    data: [{ id: 'mention', username: 'alice', display_name: 'Alice' }],
    isPending: false,
  }),
}));
jest.mock('../../hooks/useCommentLikes', () => ({ useCommentLikes: () => mockLikes }));
jest.mock('../../hooks/useProfile', () => ({ useSendFriendRequest: () => mockFriend }));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success' },
}));
const clients: QueryClient[] = [];
const shell = (node: React.ReactNode) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return (
    <QueryClientProvider client={client}>
      <KeyboardToolbarProvider>{node}</KeyboardToolbarProvider>
    </QueryClientProvider>
  );
};
const comment = (overrides: Partial<CommentWithMeta> = {}): CommentWithMeta =>
  ({
    id: 'c1',
    post_id: 'post',
    user_id: 'other',
    body: 'Hello @alice',
    parent_id: null,
    created_at: '2026-10-01T12:00:00Z',
    profile: { username: 'other', display_name: 'Other', avatar_url: null },
    like_count: 2,
    liked_by_me: false,
    ...overrides,
  }) as CommentWithMeta;
const rows = (...items: CommentWithMeta[]) => {
  mockComments.data = { pages: [items] };
};
const flush = () =>
  act(() => {
    jest.advanceTimersByTime(50);
  });
beforeEach(() => {
  mockInlinePaging = false;
  mockInlineReadable = true;
  jest.clearAllMocks();
  mockAdd.mutateAsync.mockReset().mockImplementation(() => new Promise(() => {}));
  jest.useFakeTimers();
  jest.replaceProperty(Platform, 'OS', 'android');
  mockAuth.session = { user: { id: 'self' } };
  [mockAdd, mockEdit, mockDelete, mockLike, mockDisable, mockFriend].forEach((m) => {
    m.isPending = false;
    m.uncertain = false; m.pendingInput = undefined; m.error = null;
  });
  Object.assign(mockComments, {
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
    hasNextPage: false,
    isFetchingNextPage: false,
    isFetching: false,
    isFetchNextPageError: false,
    isRefetching: false,
  });
  Object.assign(mockLikes, {
    data: undefined,
    isPending: false,
    hasNextPage: false,
    isFetchingNextPage: false,
  });
});
afterEach(() => {
  clients.splice(0).forEach((c) => c.clear());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('real comment composer and thread', () => {
  it.each(['ios', 'android'] as const)('allows editing a definitely rejected %s comment without automatically retrying', async platform => {
    jest.replaceProperty(Platform, 'OS', platform);
    mockAdd.mutateAsync.mockRejectedValueOnce({ code: '22023', status: 400 });
    const ui = render(shell(<PostCommentsThread postId="post" />));
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'Keep this comment');
    await act(async () => { fireEvent.press(ui.getByLabelText('Send comment')); });
    flush();
    expect(ui.queryByText('Retry comment')).toBeNull();
    fireEvent.press(ui.getByText('Edit failed comment'));
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('Keep this comment');
    expect(ui.getByLabelText('Send comment')).not.toBeDisabled();
    expect(mockAdd.mutateAsync).toHaveBeenCalledTimes(1);
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockAdd.mutateAsync).toHaveBeenCalledTimes(2);
    expect(mockAdd.mutateAsync.mock.calls[1][0].commandId).not.toBe(mockAdd.mutateAsync.mock.calls[0][0].commandId);
  });

  it('retains an old rejected attempt without overwriting a newer draft', async () => {
    let reject!: (error: unknown) => void;
    mockAdd.mutateAsync.mockImplementationOnce(() => new Promise((_resolve, fail) => { reject = fail; }));
    const ui = render(shell(<PostCommentsThread postId="post" />));
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'Older attempted comment');
    fireEvent.press(ui.getByLabelText('Send comment'));
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'Newer draft');
    await act(async () => { reject({ code: '22023', status: 400 }); });
    flush();
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('Newer draft');
    expect(ui.getByText('Edit failed comment')).toBeTruthy();
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), '');
    flush();
    fireEvent.press(ui.getByText('Edit failed comment'));
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('Older attempted comment');
  });

  it('shows the new comment without a visible sending label while transport is pending', async () => {
    mockInlinePaging = true;
    const ui = render(shell(<PostCommentsThread postId="post" />));
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'Immediate comment');
    await act(async () => { fireEvent.press(ui.getByLabelText('Send comment')); });
    flush();
    const props = mockInlineProps.mock.lastCall![0];
    const pending = props.submissions[0];
    expect(pending.state).toBe('sending');
    const rendered = render(shell(props.renderComment(pending.row, false)));
    expect(rendered.getByText('Immediate comment')).toBeTruthy();
    expect(rendered.queryByText(/^Sending(?:…|\.\.\.)?$/)).toBeNull();
  });
  it.each(['ios', 'android'] as const)('reuses the %s inline row actions and existing reply composer', async platform => {
    mockInlinePaging = true;
    jest.replaceProperty(Platform, 'OS', platform);
    rows(comment({ id: 'root', body: 'Root comment' }),
      comment({ id: 'child', parent_id: 'root', body: 'Inline child' }));
    const ui = render(shell(<PostCommentsThread postId="post" feedAudience="friends" />));
    expect(ui.getByText('Root comment')).toBeTruthy();
    expect(ui.getByText('Inline child')).toBeTruthy();
    fireEvent.press(ui.getAllByText('Reply')[1]);
    fireEvent.changeText(ui.getByPlaceholderText(/Reply/), 'Reply through original composer');
    await act(async () => { fireEvent.press(ui.getByText('Post')); });
    expect(mockAdd.mutateAsync.mock.calls[0][0]).toEqual(expect.objectContaining({
      postId: 'post', parentId: 'root', replyToCommentId: 'child', body: 'Reply through original composer',
    }));
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockInlineProps.mock.lastCall?.[0].scrollToSubmission).toBeUndefined();
    expect(ui.queryByText(/Show latest|Back to comments/)).toBeNull();
  });
  it('requests the top only for an accepted new root Post, not an empty tap or retry', async () => {
    mockInlinePaging = true;
    mockAdd.mutateAsync.mockRejectedValueOnce(new Error('Lost response'));
    const ui = render(shell(<PostCommentsThread postId="post" />));
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockInlineProps.mock.lastCall?.[0].scrollToSubmission).toBeUndefined();
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'New root');
    await act(async () => { fireEvent.press(ui.getByLabelText('Send comment')); });
    flush();
    const commandId = mockAdd.mutateAsync.mock.calls[0][0].commandId;
    expect(mockInlineProps.mock.lastCall?.[0].scrollToSubmission).toBe(commandId);
    fireEvent.press(ui.getByText('Retry comment'));
    expect(mockInlineProps.mock.lastCall?.[0].scrollToSubmission).toBe(commandId);
  });
  it('keeps the composer in place without a warning while waiting for the authorized read', () => {
    mockInlinePaging = true;
    mockInlineReadable = false;
    const ui = render(shell(<PostCommentsThread postId="post" />));
    const input = ui.getByPlaceholderText('Add a comment…');
    expect(input.props.editable).toBe(false);
    expect(ui.queryByText(/Comments are unavailable|Comments are turned off/)).toBeNull();
    fireEvent.changeText(input, 'Cannot send before authorization');
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockAdd.mutateAsync).not.toHaveBeenCalled();
    mockInlineReadable = true;
    ui.rerender(shell(<PostCommentsThread postId="post" />));
    expect(ui.getByPlaceholderText('Add a comment…')).toBe(input);
    expect(input.props.editable).toBe(true);
    mockInlineReadable = false;
    ui.rerender(shell(<PostCommentsThread postId="post" />));
    expect(input.props.editable).toBe(false);
  });
  it.each(['ios', 'android'] as const)('keeps %s replies inline in one newest-first list without latest navigation', (platform) => {
    jest.replaceProperty(Platform, 'OS', platform);
    const older = comment({ id: 'older', body: 'Older root' });
    const newest = comment({ id: 'newest', body: 'Newest root', created_at: '2026-10-02T12:00:00Z' });
    const olderReply = comment({ id: 'older-reply', parent_id: 'older', body: 'Older inline reply' });
    const newestReply = comment({ id: 'newest-reply', parent_id: 'newest', body: 'Newest inline reply' });
    rows(older, olderReply, newest, newestReply);
    const ui = render(shell(<PostCommentsThread postId="post" feedAudience="friends" />));
    const list = ui.UNSAFE_getByType(FlatList);
    const ids = () => ui.UNSAFE_getByType(FlatList).props.data.map(
      (item: { kind: string; comment?: CommentWithMeta; parentId?: string }) =>
        item.kind === 'toggle' ? `toggle-${item.parentId}` : item.comment?.id,
    );
    expect(ids()).toEqual(['newest', 'toggle-newest', 'older', 'toggle-older']);
    fireEvent.press(ui.getAllByLabelText('View 1 reply')[0]);
    fireEvent.press(ui.getByLabelText('View 1 reply'));
    expect(ui.UNSAFE_getAllByType(FlatList)).toHaveLength(1);
    expect(ui.UNSAFE_getByType(FlatList)).toBe(list);
    expect(ids()).toEqual(['newest', 'toggle-newest', 'newest-reply', 'older', 'toggle-older', 'older-reply']);
    expect(ui.getByText('Newest inline reply')).toBeTruthy();
    expect(ui.getByText('Older inline reply')).toBeTruthy();
    fireEvent.press(ui.getAllByLabelText('Reply to other')[1]);
    flush();
    fireEvent.changeText(ui.getByPlaceholderText('Reply to other…'), 'inline reply');
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockAdd.mutateAsync.mock.calls[0][0]).toMatchObject({ postId: 'post', parentId: 'newest', replyToCommentId: 'newest-reply', feedAudience: 'friends' });
    expect(ui.UNSAFE_getByType(FlatList)).toBe(list);
    expect(ui.queryByText(/Show latest|Latest comments available/)).toBeNull();
    expect(ui.queryByText('Back to comments')).toBeNull();
    expect(ui.getByPlaceholderText('Add a comment…')).toBeTruthy();
  });
  it.each(['ios', 'android'] as const)('clears %s immediately without overwriting the next draft; retry preserves the command', async platform => {
    jest.replaceProperty(Platform, 'OS', platform);
    let reject!: (error: Error) => void;
    mockAdd.mutateAsync.mockImplementationOnce(() => new Promise((_resolve, fail) => { reject = fail; }));
    const ui = render(shell(<PostCommentsThread postId="post" feedAudience="friends" />));
    expect(ui.getByText('No comments yet. Say something nice.')).toBeTruthy();
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), '  useful comment  ');
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockAdd.mutateAsync.mock.calls[0][0]).toEqual({
      postId: 'post',
      body: 'useful comment',
      parentId: null,
      replyToCommentId: null,
      feedAudience: 'friends',
      commandId: expect.any(String),
      account: expect.objectContaining({ userId: 'self' }),
    });
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('');
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'new');
    await act(async () => { reject(new Error('Connection failed')); });
    flush();
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('new');
    expect(ui.getByText(/Comment submission could not be confirmed/)).toBeTruthy();
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockAdd.mutateAsync).toHaveBeenCalledTimes(1);
    fireEvent.press(ui.getByText('Retry comment'));
    expect(mockAdd.mutateAsync.mock.calls[1][0]).toBe(mockAdd.mutateAsync.mock.calls[0][0]);
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('new');
  });
  it('shows the preserved uncertain edit and retries it without accepting changed input', () => {
    mockEdit.uncertain = true;
    mockEdit.pendingInput = { postId: 'post', commentId: 'c1', body: 'Original attempted edit' };
    mockEdit.error = new Error('offline');
    const ui = render(shell(<PostCommentsThread postId="post" />));
    expect(ui.getByText('Original attempted edit')).toBeTruthy();
    expect(ui.getByPlaceholderText('Add a comment…').props.editable).toBe(false);
    expect(ui.getByLabelText('Send comment')).toBeDisabled();
    fireEvent.press(ui.getByText('Retry original edit'));
    expect(mockEdit.mutate).toHaveBeenCalledWith(mockEdit.pendingInput, expect.objectContaining({ onSuccess: expect.any(Function) }));
  });
  it('selects a mention, validates whitespace, and displays the length limit', () => {
    const ui = render(shell(<PostCommentsThread postId="post" />));
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'Hey @al');
    fireEvent.press(ui.getByLabelText('Mention @alice'));
    flush();
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('Hey @alice ');
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), '   ');
    expect(ui.getByText('Comment cannot be empty')).toBeTruthy();
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockAdd.mutateAsync).not.toHaveBeenCalled();
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'x'.repeat(2000));
    expect(ui.getByText('2000/2000')).toBeTruthy();
    expect(ui.getByPlaceholderText('Add a comment…').props.maxLength).toBe(2000);
  });
  it.each(['add', 'edit', 'anonymous'])('preserves the composition lock while %s', (mode) => {
    if (mode === 'add') mockAdd.isPending = true;
    if (mode === 'edit') mockEdit.isPending = true;
    if (mode === 'anonymous') mockAuth.session = null;
    const ui = render(shell(<PostCommentsThread postId="post" />));
    expect(ui.getByPlaceholderText('Add a comment…').props.editable).toBe(false);
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'hello');
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockAdd.mutateAsync).not.toHaveBeenCalled();
  });
  it.each(['ios', 'android'] as const)('dismisses the %s keyboard and retires stale reply input events on Post', async platform => {
    jest.replaceProperty(Platform, 'OS', platform);
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    rows(comment());
    mockAdd.mutateAsync.mockResolvedValueOnce(comment({ id: 'saved-reply', parent_id: 'c1' }));
    const ui = render(shell(<PostCommentsThread postId="post" />));
    const list = ui.UNSAFE_getByType(FlatList);
    fireEvent.press(ui.getByLabelText('Reply to other'));
    const oldInput = ui.getByPlaceholderText('Reply to other…');
    fireEvent.changeText(oldInput, '@other reply to send');
    const lateChange = oldInput.props.onChangeText;
    await act(async () => { fireEvent.press(ui.getByLabelText('Send comment')); });
    expect(dismiss).toHaveBeenCalledTimes(1);
    const freshInput = ui.getByPlaceholderText('Add a comment…');
    expect(freshInput).not.toBe(oldInput);
    expect(freshInput.props.value).toBe('');
    expect(ui.queryByText('Replying to other')).toBeNull();
    act(() => lateChange('@other reply committed by the old keyboard'));
    flush();
    expect(freshInput.props.value).toBe('');
    expect(ui.UNSAFE_getByType(FlatList)).toBe(list);
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(dismiss).toHaveBeenCalledTimes(1);
    fireEvent.changeText(freshInput, 'A new comment');
    await act(async () => { fireEvent.press(ui.getByLabelText('Send comment')); });
    expect(dismiss).toHaveBeenCalledTimes(2);
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('');
  });
  it('locks nonowners but permits the post owner and dismisses a hidden embedded composer', () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    const ui = render(shell(<PostCommentsThread postId="post" commentsDisabled />));
    expect(ui.getByText('Comments are turned off.')).toBeTruthy();
    expect(ui.getByText('Comments are turned off on this post.')).toBeTruthy();
    ui.rerender(
      shell(
        <PostCommentsThread
          postId="post"
          commentsDisabled
          postOwnerId="self"
          embedInSheet
          fetchEnabled={false}
        />,
      ),
    );
    expect(ui.getByPlaceholderText('Add a comment…')).toBeTruthy();
    expect(dismiss).toHaveBeenCalled();
  });
  it.each([false, true])('retries a %s cached read failure', (cached) => {
    if (cached) rows(comment());
    Object.assign(mockComments, { isError: true, error: { status: 503 } });
    const ui = render(shell(<PostCommentsThread postId="post" />));
    expect(
      ui.getByText(
        cached
          ? 'Couldn’t refresh comments. Showing previously loaded comments.'
          : "Couldn't load comments.",
      ),
    ).toBeTruthy();
    fireEvent.press(ui.getByText('Try again'));
    expect(mockComments.refetch).toHaveBeenCalledTimes(1);
  });
  it('shows loading and suppresses duplicate pagination', () => {
    mockComments.isLoading = true;
    const ui = render(shell(<PostCommentsThread postId="post" />));
    expect(ui.getByLabelText('Loading comments')).toBeTruthy();
    mockComments.isLoading = false;
    rows(comment());
    mockComments.hasNextPage = true;
    ui.rerender(shell(<PostCommentsThread postId="post" />));
    fireEvent(ui.UNSAFE_getByType(FlatList), 'endReached');
    expect(mockComments.fetchNextPage).toHaveBeenCalledTimes(1);
    mockComments.isFetchingNextPage = true;
    ui.rerender(shell(<PostCommentsThread postId="post" />));
    fireEvent(ui.UNSAFE_getByType(FlatList), 'endReached');
    expect(mockComments.fetchNextPage).toHaveBeenCalledTimes(1);
  });
  it('does not relayout unchanged comment bodies while typing or adding a later page', () => {
    const format = jest.spyOn(time, 'formatCompactRelativeTime');
    const first = comment();
    rows(first);
    const ui = render(shell(<PostCommentsThread postId="post" />));
    const count = format.mock.calls.length;
    fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), 'draft');
    expect(format).toHaveBeenCalledTimes(count);
    mockComments.data = { pages: [[first], [comment({ id: 'older', created_at: '2026-09-01T00:00:00Z' })]] };
    ui.rerender(shell(<PostCommentsThread postId="post" />));
    expect(format).toHaveBeenCalledTimes(count + 1);
    format.mockRestore();
  });
  it('keeps the pagination footer height and requires explicit retry after a page failure', () => {
    rows(comment());
    mockComments.hasNextPage = true;
    const ui = render(shell(<PostCommentsThread postId="post" />));
    const footerHeight = () => StyleSheet.flatten(ui.UNSAFE_getByType(FlatList).props.ListFooterComponent.props.style).height;
    expect(mockComments.fetchNextPage).toHaveBeenCalledTimes(1);
    mockComments.fetchNextPage.mockClear();
    const height = footerHeight();
    mockComments.isFetching = true;
    mockComments.isFetchingNextPage = true;
    ui.rerender(shell(<PostCommentsThread postId="post" />));
    expect(footerHeight()).toBe(height);
    fireEvent(ui.UNSAFE_getByType(FlatList), 'endReached');
    expect(mockComments.fetchNextPage).not.toHaveBeenCalled();
    Object.assign(mockComments, { isFetching: false, isFetchingNextPage: false,
      isError: true, isFetchNextPageError: true, error: { status: 503 } });
    ui.rerender(shell(<PostCommentsThread postId="post" />));
    expect(footerHeight()).toBe(height);
    fireEvent(ui.UNSAFE_getByType(FlatList), 'endReached');
    expect(mockComments.fetchNextPage).not.toHaveBeenCalled();
    fireEvent.press(ui.getByText('Try again'));
    expect(mockComments.fetchNextPage).toHaveBeenCalledWith({ cancelRefetch: false });
    expect(mockComments.refetch).not.toHaveBeenCalled();
  });
  it('releases each overlapping heart guard independently, including failed writes', async () => {
    rows(comment(), comment({ id: 'c2' }));
    let finishFirst!: () => void, failSecond!: () => void;
    mockLike.mutateAsync.mockImplementationOnce(() => new Promise<void>(resolve => { finishFirst = resolve; }))
      .mockImplementationOnce(() => new Promise((_resolve, reject) => { failSecond = () => reject(new Error('failed')); }));
    const ui = render(shell(<PostCommentsThread postId="post" />));
    fireEvent.press(ui.getAllByLabelText('Like comment')[0]);
    fireEvent.press(ui.getAllByLabelText('Like comment')[1]);
    expect(mockLike.mutateAsync).toHaveBeenCalledTimes(2);
    expect(ui.queryByText('Couldn’t confirm the heart update.')).toBeNull();
    await act(async () => { finishFirst(); failSecond(); });
    expect(ui.getByText('Couldn’t confirm the heart update.')).toBeTruthy();
    fireEvent.press(ui.getAllByLabelText('Like comment')[0]);
    expect(ui.queryByText('Couldn’t confirm the heart update.')).toBeNull();
    fireEvent.press(ui.getAllByLabelText('Like comment')[1]);
    expect(mockLike.mutateAsync).toHaveBeenCalledTimes(4);
  });
  it('expands replies, targets the root and preserves a failed reply without restoring its draft', async () => {
    mockAdd.mutateAsync.mockRejectedValueOnce(new Error('Retry reply'));
    rows(comment(), comment({ id: 'reply', parent_id: 'c1', body: 'A reply' }));
    const ui = render(shell(<PostCommentsThread postId="post" />));
    fireEvent.press(ui.getByLabelText('View 1 reply'));
    expect(ui.getByText('A reply')).toBeTruthy();
    fireEvent.press(ui.getAllByLabelText('Reply to other')[1]);
    flush();
    fireEvent.changeText(ui.getByPlaceholderText('Reply to other…'), ' @other answer ');
    fireEvent.press(ui.getByLabelText('Send comment'));
    expect(mockAdd.mutateAsync.mock.calls[0][0]).toMatchObject({
      parentId: 'c1',
      replyToCommentId: 'reply',
      body: '@other answer',
    });
    await act(async () => {});
    flush();
    expect(ui.getByText(/Comment submission could not be confirmed/)).toBeTruthy();
    expect(ui.getByPlaceholderText('Add a comment…').props.value).toBe('');
    fireEvent.press(ui.getByLabelText('Hide replies'));
    expect(ui.queryByText('A reply')).toBeNull();
  });
  it('navigates a profile and mention, reports only the exact comment, and guards in-flight likes', async () => {
    rows(comment());
    const ui = render(shell(<PostCommentsThread postId="post" />));
    fireEvent.press(ui.getByLabelText('other profile'));
    fireEvent.press(ui.getByText('@alice'));
    expect(mockRouter.push).toHaveBeenCalledTimes(2);
    fireEvent.press(ui.getByLabelText('Report comment'));
    expect(mockReport).toHaveBeenCalledWith({ reportedUserId: 'other', commentId: 'c1' });
    fireEvent.press(ui.getByLabelText('Like comment'));
    fireEvent.press(ui.getByLabelText('Like comment'));
    expect(mockLike.mutateAsync).toHaveBeenCalledTimes(1);
    expect(mockLike.mutateAsync.mock.calls[0][0]).toEqual({
      postId: 'post',
      commentId: 'c1',
      liked: false,
    });
    await act(async () => {});
    fireEvent.press(ui.getByLabelText('Like comment'));
    expect(mockLike.mutateAsync).toHaveBeenCalledTimes(2);
    fireEvent.press(ui.getByLabelText('2 likes, tap to see who liked'));
    expect(ui.getByText('Likes · 0')).toBeTruthy();
    fireEvent.press(ui.getByLabelText('Close'));
  });
  it.each(['ios', 'android'] as const)(
    'edits and deletes owned comments only after %s dismissal',
    (platform) => {
      jest.replaceProperty(Platform, 'OS', platform);
      rows(comment({ user_id: 'self', body: 'Original' }));
      const ui = render(shell(<PostCommentsThread postId="post" feedAudience="friends" />));
      fireEvent.press(ui.getByLabelText('Edit or delete comment'));
      const modal = ui.UNSAFE_getAllByType(Modal).find((m) => m.props.visible)!;
      fireEvent.press(ui.getByLabelText('Edit comment'));
      if (platform === 'ios') act(() => modal.props.onDismiss());
      else flush();
      expect(ui.getByText('Editing comment')).toBeTruthy();
      fireEvent.changeText(ui.getByPlaceholderText('Add a comment…'), ' Changed ');
      fireEvent.press(ui.getByLabelText('Save comment'));
      expect(mockEdit.mutate.mock.calls[0][0]).toEqual({
        postId: 'post',
        commentId: 'c1',
        body: 'Changed',
      });
      act(() => mockEdit.mutate.mock.calls[0][1].onError(new Error('')));
      expect(ui.getByText(/Comment update could not be confirmed/)).toBeTruthy();
      act(() => mockEdit.mutate.mock.calls[0][1].onSuccess());
      fireEvent.press(ui.getByLabelText('Edit or delete comment'));
      const deletionModal = ui.UNSAFE_getAllByType(Modal).find((m) => m.props.visible)!;
      fireEvent.press(ui.getByLabelText('Delete comment'));
      if (platform === 'ios') act(() => deletionModal.props.onDismiss());
      else flush();
      expect(mockDelete.mutateAsync).not.toHaveBeenCalled();
      expect(mockDialog.mock.calls[0][0].title).toBe('Delete comment?');
      act(() => mockDialog.mock.calls[0][0].actions[1].onPress());
      expect(mockDelete.mutateAsync).toHaveBeenCalledWith({
        postId: 'post',
        commentId: 'c1',
        feedAudience: 'friends',
      });
    },
  );
});

describe('native comment sheet', () => {
  it.each(['ios', 'android'] as const)(
    'uses one keyboard viewport with the correct %s sheet boundary', (platform) => {
      jest.replaceProperty(Platform, 'OS', platform);
      rows(comment());
      const ui = render(shell(
        <PostCommentsSheet visible postId="post" postOwnerId="self" onClose={jest.fn()} />,
      ));
      const viewports = ui.UNSAFE_getAllByType(AppKeyboardViewport);
      expect(viewports).toHaveLength(1);
      const viewport = viewports[0];
      expect(viewport.findAllByProps({ accessibilityLabel: 'Close comments' }).length > 0)
        .toBe(platform === 'android');
      expect(viewport.findAllByProps({ accessibilityLabel: 'Turn off comments on this post' }).length > 0)
        .toBe(platform === 'android');
      expect(viewport.findAllByType(PostCommentsThread)).toHaveLength(1);
      if (platform === 'android') {
        expect(StyleSheet.flatten(viewport.props.style)).toMatchObject({
          flex: 1, justifyContent: 'flex-end', paddingTop: 0,
        });
        expect(StyleSheet.flatten(React.Children.only(viewport.props.children).props.style))
          .toMatchObject({ flexShrink: 1, minHeight: 0 });
      }
      const input = ui.getByPlaceholderText('Add a comment…');
      const draft = 'First line\nSecond line\nThird line';
      fireEvent.changeText(input, draft);
      expect(input.props.value).toBe(draft);
      expect(input.props.multiline).toBe(true);
      expect(StyleSheet.flatten(input.props.style)).toMatchObject({
        minHeight: 48, maxHeight: 120, paddingVertical: 13,
        lineHeight: 20, textAlignVertical: 'top', includeFontPadding: false,
      });
      expect(StyleSheet.flatten(ui.getByLabelText('Send comment').props.style)).toMatchObject({
        minHeight: 48, paddingHorizontal: 16,
      });
      expect(mockAdd.mutateAsync).not.toHaveBeenCalled();
    },
  );
  it.each(['ios', 'android'] as const)('dismisses the keyboard before the %s sheet', (platform) => {
    jest.replaceProperty(Platform, 'OS', platform);
    const callbacks: Record<string, () => void> = {};
    const addListener = Keyboard.addListener.bind(Keyboard);
    jest.spyOn(Keyboard, 'addListener').mockImplementation((event, callback) => {
      callbacks[event] = callback as () => void;
      return addListener(event, callback);
    });
    const dismiss = jest.spyOn(Keyboard, 'dismiss'),
      close = jest.fn();
    const ui = render(
      shell(
        <PostCommentsSheet
          visible
          postId="post"
          postOwnerId="self"
          commentCount={1200}
          onClose={close}
        />,
      ),
    );
    expect(ui.getByText('1.2k')).toBeTruthy();
    fireEvent(ui.getByLabelText('Turn off comments on this post'), 'valueChange', true);
    expect(mockDisable.mutate).toHaveBeenCalledWith({ postId: 'post', disabled: true }, { onError: expect.any(Function) });
    act(() => callbacks[platform === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow']());
    fireEvent.press(ui.getByLabelText('Close comments'));
    expect(dismiss).toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    act(() => callbacks[platform === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide']());
    fireEvent.press(ui.getByLabelText('Dismiss comments'));
    expect(close).toHaveBeenCalledTimes(1);
    ui.rerender(shell(<PostCommentsSheet visible={false} postId="post" onClose={close} />));
    expect(ui.queryByText('Comments')).toBeNull();
  });
  it.each(['ios', 'android'] as const)('hands off reports after %s dismissal', (platform) => {
    jest.replaceProperty(Platform, 'OS', platform);
    rows(comment());
    const close = jest.fn();
    const ui = render(shell(<PostCommentsSheet visible postId="post" onClose={close} />));
    const modal = ui.UNSAFE_getAllByType(Modal).find((m) => m.props.visible)!;
    fireEvent.press(ui.getByLabelText('Report comment'));
    expect(close).toHaveBeenCalledTimes(1);
    expect(mockReport).not.toHaveBeenCalled();
    if (platform === 'ios') act(() => modal.props.onDismiss());
    else flush();
    expect(mockReport).toHaveBeenCalledWith({ reportedUserId: 'other', commentId: 'c1' });
  });
  it.each([
    [0, 1000, true],
    [10000, 0, true],
    [-10000, -800, false],
    [30, 800, true],
    [0, 0, false],
    [500, 0, false],
  ])('handles drag %s / velocity %s', async (translationY, velocityY, shouldClose) => {
    const close = jest.fn();
    const ui = render(shell(<PostCommentsSheet visible postId="post" onClose={close} />));
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    const handlers = ui.UNSAFE_getByType(GestureDetector).props.gesture.handlers;
    await act(async () => {
      handlers.onStart({});
      handlers.onUpdate({ translationY });
      handlers.onEnd({ translationY, velocityY });
      jest.advanceTimersByTime(50);
    });
    expect(close.mock.calls.length > 0).toBe(shouldClose);
  });
});

describe('comment voter list', () => {
  it('renders loading and empty states', () => {
    mockLikes.isPending = true;
    const close = jest.fn();
    const ui = render(shell(<CommentLikesSheet visible commentId="c1" onClose={close} />));
    expect(ui.getByLabelText('Loading likes')).toBeTruthy();
    mockLikes.isPending = false;
    ui.rerender(shell(<CommentLikesSheet visible commentId="c1" onClose={close} />));
    expect(ui.getByText('No likes yet.')).toBeTruthy();
    fireEvent.press(ui.getByLabelText('Close'));
    expect(close).toHaveBeenCalled();
  });
  it.each(['none', 'pending_out', 'friends', 'self'] as const)(
    'shows %s friendship controls and safely paginates',
    (status) => {
      mockLikes.data = {
        pages: [
          [
            {
              id: 'like',
              user_id: status === 'self' ? 'self' : 'other',
              created_at: '2026-10-01',
              friendship_status: status,
              profile: {
                username: 'other',
                display_name: 'Other',
                avatar_url: null,
                equipped_border_key: null,
              },
            },
          ],
        ],
      };
      mockLikes.hasNextPage = true;
      const ui = render(shell(<CommentLikesSheet visible commentId="c1" onClose={jest.fn()} />));
      expect(ui.getByText('Likes · 1+')).toBeTruthy();
      if (status === 'none') {
        fireEvent.press(ui.getByText('+ Friend'));
        expect(mockFriend.mutate.mock.calls[0][0]).toEqual({ addresseeId: 'other' });
        act(() => mockFriend.mutate.mock.calls[0][1].onSuccess());
        flush();
      } else if (status === 'pending_out') {
        fireEvent.press(ui.getByText('Pending'));
        expect(mockFriend.mutate).not.toHaveBeenCalled();
      } else expect(ui.queryByText('+ Friend')).toBeNull();
      fireEvent(ui.UNSAFE_getByType(FlatList), 'endReached');
      expect(mockLikes.fetchNextPage).toHaveBeenCalledTimes(1);
      mockLikes.isFetchingNextPage = true;
      ui.rerender(shell(<CommentLikesSheet visible commentId="c1" onClose={jest.fn()} />));
      fireEvent(ui.UNSAFE_getByType(FlatList), 'endReached');
      expect(mockLikes.fetchNextPage).toHaveBeenCalledTimes(1);
    },
  );
});
