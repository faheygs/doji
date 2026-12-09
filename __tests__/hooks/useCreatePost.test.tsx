import React from 'react';
import { act, cleanup, renderHook } from '@testing-library/react-native';
import { notifyManager, QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { useCreatePost } from '../../hooks/useUserEvent';
import { executeCommand } from '../../lib/commandGateway';
import { apiFailureDetails } from '../../lib/apiFailureTelemetry';
import { uploadPostMedia, uploadPostVideo } from '../../utils/upload';
import { getCommittedPostReceipt } from '../../lib/dojiWriteReceipt';
import { scheduleQueryInvalidation } from '../../lib/queryInvalidationBatcher';

let mockSession: { user: { id: string } } | null;
const mockFetchProfile = jest.fn();
jest.mock('../../stores/useAuthStore', () => ({
  captureProfileAccount: () => {
    const userId = mockSession?.user.id;
    return { userId, isCurrent: () => mockSession?.user.id === userId };
  },
  useAuthStore: Object.assign((selector: (state: unknown) => unknown) =>
    selector({ session: mockSession, fetchProfile: mockFetchProfile }), {
      getState: () => ({ session: mockSession }),
    }),
}));
jest.mock('../../lib/supabase');
jest.mock('../../utils/upload', () => ({ uploadPostMedia: jest.fn(), uploadPostVideo: jest.fn() }));
jest.mock('../../lib/commandGateway', () => ({ executeCommand: jest.fn() }));
jest.mock('../../lib/dojiWriteReceipt', () => ({ getCommittedPostReceipt: jest.fn() }));
jest.mock('../../lib/queryInvalidationBatcher', () => ({ scheduleQueryInvalidation: jest.fn() }));

const command = jest.mocked(executeCommand);
const key = ['userEvent', 'today', 'member'];
const payload = {
  userEventId: 'event',
  caption: '',
  isLate: false,
  photoUri: null,
  frontPhotoUri: null,
  videoUri: null,
};
const post = { id: 'post', user_event_id: 'event' };
let client: QueryClient;
function setup() {
  return renderHook(() => useCreatePost(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}
beforeEach(() => {
  jest.clearAllMocks();
  notifyManager.setScheduler((callback) => callback());
  mockSession = { user: { id: 'member' } };
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  command.mockResolvedValue({ data: post, error: null } as never);
  jest
    .mocked(uploadPostMedia)
    .mockImplementation(async (_event, _id, _uri, slot) => `https://media.test/${slot}`);
  jest.mocked(uploadPostVideo).mockResolvedValue('https://media.test/video');
  jest.mocked(getCommittedPostReceipt).mockResolvedValue(null);
});
afterEach(() => {
  cleanup();
  client.clear();
  notifyManager.setScheduler((callback) => setTimeout(callback, 0));
});

test.each(['pending', 'buy_in_open'])(
  'submits one atomic command and reconciles %s after cancelling pre-commit reads',
  async (status) => {
    client.setQueryData(key, { id: 'event', status, completed_at: null });
    const refetch = jest.spyOn(client, 'refetchQueries');
    const cancel = jest.spyOn(client, 'cancelQueries');
    const { result } = setup();
    await act(async () => {
      expect(await result.current.mutateAsync(payload)).toEqual(post);
    });
    expect(command.mock.calls).toEqual([
      [
        'complete_doji_with_post',
        {
          p_user_event_id: 'event',
          p_post_type: 'photo',
          p_caption: '',
          p_photo_url: null,
          p_front_photo_url: null,
          p_video_url: null,
          p_visibility: 'friends',
          p_idempotency_key: 'complete-doji:occurrence:event',
        },
        { expectedUserId: 'member', isCurrent: expect.any(Function) },
      ],
    ]);
    expect(client.getQueryData(key)).toEqual({
      id: 'event',
      status: status === 'buy_in_open' ? 'late' : 'completed',
      completed_at: expect.any(String),
    });
    expect(cancel).toHaveBeenCalledWith({ queryKey: key }, { revert: false, silent: true });
    expect(refetch).toHaveBeenCalledWith({ queryKey: key });
    expect(scheduleQueryInvalidation).toHaveBeenCalledWith(client, [
      'profile',
      'leaderboard',
    ]);
    expect(mockFetchProfile).toHaveBeenCalledWith('member');
    expect(uploadPostMedia).not.toHaveBeenCalled();
    expect(uploadPostVideo).not.toHaveBeenCalled();
  },
);

test.each(['photo', 'task', 'format'])(
  '%s stays locked during submission and replaces stale feed reads after confirmation',
  async (kind) => {
    const previous = { id: 'event', daily_event_id: 'daily', status: 'pending', challenge: { type: kind } };
    client.setQueryData(key, previous);
    let confirm!: (value: never) => void;
    command.mockImplementation(() => new Promise(resolve => { confirm = resolve; }));
    const feedKey = ['feed', 'daily', 'everyone', 'member', 'full'];
    let oldRead!: (value: string[]) => void;
    let newRead!: (value: string[]) => void;
    const read = jest.fn()
      .mockImplementationOnce(() => new Promise(resolve => { oldRead = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { newRead = resolve; }));
    const observer = new QueryObserver(client, { queryKey: feedKey, queryFn: read });
    const unsubscribe = observer.subscribe(() => {});
    const adjacent = ['feed', 'daily', 'friends', 'member', 'full'];
    const otherAccount = ['feed', 'daily', 'everyone', 'other', 'full'];
    const otherEvent = ['feed', 'other-daily', 'everyone', 'member', 'full'];
    client.setQueryData(adjacent, []);
    client.setQueryData(otherAccount, ['unrelated']);
    client.setQueryData(otherEvent, ['unrelated']);
    const { result } = setup();
    await act(async () => {
      const submission = result.current.mutateAsync({ ...payload, postType: kind === 'photo' ? 'photo' : 'task_complete' });
      for (let i = 0; i < 15; i++) await Promise.resolve();
      expect(client.getQueryData(key)).toEqual(previous);
      confirm({ data: post, error: null } as never);
      await submission;
      expect(read).toHaveBeenCalledTimes(2);
      expect(client.getQueryData(key)).toMatchObject({ status: 'completed' });
      expect(client.getQueryState(adjacent)?.isInvalidated).toBe(true);
      expect(client.getQueryState(otherAccount)?.isInvalidated).toBe(false);
      expect(client.getQueryState(otherEvent)?.isInvalidated).toBe(false);
      oldRead([]);
      await Promise.resolve();
      expect(client.getQueryData(feedKey)).toBeUndefined();
      newRead(['confirmed-post']);
      for (let i = 0; i < 10; i++) await Promise.resolve();
      expect(client.getQueryData(feedKey)).toEqual(['confirmed-post']);
    });
    unsubscribe();
  },
);

test('a late post receipt cannot unlock a newer occurrence or a replacement account', async () => {
  const newer = { id: 'next-event', status: 'pending' };
  client.setQueryData(key, newer);
  const { result } = setup();
  await act(async () => { await result.current.mutateAsync(payload); });
  expect(client.getQueryData(key)).toEqual(newer);
  expect(mockFetchProfile).not.toHaveBeenCalled();
  client.setQueryData(key, { id: 'event', status: 'pending' });
  command.mockImplementation(async () => {
    mockSession = { user: { id: 'another-member' } };
    return { data: post, error: null } as never;
  });
  await act(async () => { await expect(result.current.mutateAsync(payload)).rejects.toThrow('account changed'); });
  expect(mockFetchProfile).not.toHaveBeenCalled();
  expect(client.getQueryData(key)).toMatchObject({ status: 'pending' });
});
test('uploads all supplied media under the same idempotency key before completing', async () => {
  const { result } = setup();
  await act(async () => {
    await result.current.mutateAsync({
      ...payload,
      caption: 'A caption',
      commandId: 'attempt',
      photoUri: 'local:photo',
      frontPhotoUri: 'local:front',
      videoUri: 'local:video',
    });
  });
  expect(jest.mocked(uploadPostMedia).mock.calls).toEqual([
    ['event', 'attempt', 'local:photo', 'photo'],
    ['event', 'attempt', 'local:front', 'front'],
  ]);
  expect(uploadPostVideo).toHaveBeenCalledWith('event', 'attempt', 'local:video');
  expect(command).toHaveBeenCalledWith(
    'complete_doji_with_post',
    expect.objectContaining({
      p_photo_url: 'https://media.test/photo',
      p_front_photo_url: 'https://media.test/front',
      p_video_url: 'https://media.test/video',
      p_idempotency_key: 'attempt',
      p_caption: 'A caption',
    }),
    { expectedUserId: 'member', isCurrent: expect.any(Function) },
  );
});
test('task completion preserves explicit post type and cannot invent a cached event', async () => {
  const { result } = setup();
  await act(async () => {
    await result.current.mutateAsync({ ...payload, postType: 'task_complete' });
  });
  expect(command).toHaveBeenCalledWith(
    'complete_doji_with_post',
    expect.objectContaining({ p_post_type: 'task_complete' }),
    { expectedUserId: 'member', isCurrent: expect.any(Function) },
  );
  expect(client.getQueryData(key)).toBeUndefined();
});
test('signout rejects before uploads or writes', async () => {
  mockSession = null;
  const { result } = setup();
  await act(async () => {
    await expect(result.current.mutateAsync(payload)).rejects.toThrow('Not authenticated');
  });
  expect(command).not.toHaveBeenCalled();
  expect(mockFetchProfile).not.toHaveBeenCalled();
});
test('original caption validation rejects before upload or command', async () => {
  const { result } = setup();
  await act(async () => {
    await expect(result.current.mutateAsync({ ...payload, caption: 'this is fucking awful' })).rejects.toMatchObject({ reason: 'prohibited_language' });
  });
  expect(command).not.toHaveBeenCalled();
  expect(uploadPostMedia).not.toHaveBeenCalled();
});
test('failed upload prevents completion and restores optimistic state', async () => {
  const previous = { id: 'event', status: 'open' };
  client.setQueryData(key, previous);
  jest.mocked(uploadPostVideo).mockRejectedValue(new Error('Upload failed'));
  const { result } = setup();
  await act(async () => {
    await expect(result.current.mutateAsync({ ...payload, videoUri: 'local' })).rejects.toThrow(
      'Upload failed',
    );
  });
  expect(command).not.toHaveBeenCalled();
  expect(getCommittedPostReceipt).not.toHaveBeenCalled();
  expect(client.getQueryData(key)).toEqual(previous);
});

test('unexpected upload exceptions are not disguised as policy rejection', async () => {
  const failure = new TypeError('synthetic upload bug');
  jest.mocked(uploadPostMedia).mockRejectedValueOnce(failure);
  const { result } = setup();
  await act(async () => {
    await expect(result.current.mutateAsync({ ...payload, photoUri: 'local', caption: 'private answer' })).rejects.toBe(failure);
  });
  expect(apiFailureDetails(failure).kind).toBe('unexpected');
  expect(uploadPostMedia).toHaveBeenCalledTimes(1);
  expect(command).not.toHaveBeenCalled();
});
test('ambiguous command response checks the committed receipt, never inserts a duplicate', async () => {
  command.mockResolvedValue({ error: new Error('Gateway timeout'), data: null } as never);
  jest.mocked(getCommittedPostReceipt).mockResolvedValue(post as never);
  const { result } = setup();
  await act(async () => {
    expect(await result.current.mutateAsync(payload)).toEqual(post);
  });
  expect(getCommittedPostReceipt).toHaveBeenCalledWith('event');
  expect(command).toHaveBeenCalledTimes(1);
  expect(mockFetchProfile).toHaveBeenCalledWith('member');
});
test.each([true, false])(
  'uncommitted command failure rolls back existing cache (%s)',
  async (cached) => {
    const previous = { id: 'event', status: 'open' };
    if (cached) client.setQueryData(key, previous);
    command.mockResolvedValue({ data: null, error: new Error('Closed') } as never);
    const { result } = setup();
    await act(async () => {
      await expect(result.current.mutateAsync(payload)).rejects.toThrow('Closed');
    });
    expect(client.getQueryData(key)).toEqual(cached ? previous : undefined);
    expect(command).toHaveBeenCalledTimes(1);
    expect(scheduleQueryInvalidation).not.toHaveBeenCalled();
  },
);
test('failed confirmation read preserves the original uncertain command failure', async () => {
  const failure = { message: 'Gateway timeout', status: 504 };
  command.mockResolvedValue({ error: failure, data: null } as never);
  jest.mocked(getCommittedPostReceipt).mockRejectedValue(new Error('Receipt unavailable'));
  const { result } = setup();
  await act(async () => { await expect(result.current.mutateAsync(payload)).rejects.toBe(failure); });
  expect(command).toHaveBeenCalledTimes(1);
  expect(scheduleQueryInvalidation).not.toHaveBeenCalled();
});

test('an empty command response cannot unlock the feed without a post receipt', async () => {
  client.setQueryData(key, { id: 'event', status: 'pending' });
  command.mockResolvedValue({ data: null, error: null } as never);
  const { result } = setup();
  await act(async () => { await expect(result.current.mutateAsync(payload)).rejects.toThrow('confirmation was missing'); });
  expect(result.current.uncertain).toBe(true);
  expect(client.getQueryData(key)).toMatchObject({ status: 'pending' });
  expect(mockFetchProfile).not.toHaveBeenCalled();
});

test('explicit uncertain retry checks the receipt before repeating an upload', async () => {
  command.mockResolvedValueOnce({ data: null, error: new Error('timeout') } as never);
  const { result } = setup();
  const input = { ...payload, photoUri: 'local:original', caption: 'original' };
  await act(async () => { await expect(result.current.mutateAsync(input)).rejects.toThrow('timeout'); });
  jest.mocked(getCommittedPostReceipt).mockResolvedValueOnce(post as never);
  await act(async () => { expect(await result.current.mutateAsync(input)).toEqual(post); });
  expect(uploadPostMedia).toHaveBeenCalledTimes(1);
  expect(command).toHaveBeenCalledTimes(1);
  expect(result.current.uncertain).toBe(false);
});

test('concurrent taps share media upload and completion', async () => {
  let finish!: (value: never) => void;
  command.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { result } = setup();
  await act(async () => {
    const first = result.current.mutateAsync({ ...payload, photoUri: 'local' });
    const second = result.current.mutateAsync({ ...payload, photoUri: 'local' });
    for (let i = 0; i < 15; i++) await Promise.resolve();
    expect(uploadPostMedia).toHaveBeenCalledTimes(1);
    expect(command).toHaveBeenCalledTimes(1);
    finish({ data: post, error: null } as never);
    await Promise.all([first, second]);
  });
});
