import { type InfiniteData, useMutation, useQueryClient } from '@tanstack/react-query';
import { ContentValidationError, filterContent } from '../lib/contentFilter';
import { newCommandId } from '../lib/idempotency';
import { captureProfileAccount, useAuthStore } from '../stores/useAuthStore';
import { settleCommentWindow } from '../lib/commentWindowCache';
import type { Comment, Post } from '../types/database';
import { mapInfinitePosts } from '../lib/postCache';
import { refreshPostEngagement } from '../lib/postEngagement';
import type { FeedAudience } from '../lib/feedAudience';
import { executeCommand } from '../lib/commandGateway';
import { useActionIntent } from './useActionIntent';

export function useEditComment(postId = 'current') {
  const client = useQueryClient();
  const uid = useAuthStore((s) => s.session?.user?.id);
  const intent = useActionIntent<{ postId: string; commentId: string; body: string }>(`comment-edit:${postId}`);
  const isCurrentMember = () => !!uid && useAuthStore.getState().session?.user.id === uid;
  const mutation = useMutation({
    mutationKey: ['editComment', uid],
    mutationFn: async (vars: {
      postId: string;
      commentId: string;
      body: string;
      commandId?: string;
    }) => {
      if (!uid || !isCurrentMember()) throw new Error('Not authenticated');
      const body = vars.body.trim();
      if (!body) throw new ContentValidationError('empty_comment');
      if (!filterContent(body).ok) throw new ContentValidationError('prohibited_language');
      await intent.run({ postId: vars.postId, commentId: vars.commentId, body }, async (original, commandId, isCurrent) => {
        vars.commandId = commandId;
        const { error } = await executeCommand('edit_comment', {
          p_comment_id: original.commentId, p_body: original.body, p_idempotency_key: commandId,
        }, { expectedUserId: uid, isCurrent });
        if (error) throw error;
      }, { commandId: vars.commandId });
    },
    onMutate: (vars) => {
      if (!isCurrentMember()) return undefined;
      const body = vars.body.trim();
      if (!body || !filterContent(body).ok) return undefined;
      if (intent.pendingInput && (intent.pendingInput.commentId !== vars.commentId || intent.pendingInput.body !== body)) return undefined;
      const previous = client.getQueriesData<InfiniteData<Comment[]>>({
        predicate: (query) => query.queryKey[0] === 'comments' && query.queryKey[1] === vars.postId,
      });
      void client.cancelQueries(
        {
          predicate: (query) =>
            query.queryKey[0] === 'comments' && query.queryKey[1] === vars.postId,
        },
        { revert: false, silent: true },
      );
      client.setQueriesData<InfiniteData<Comment[]>>(
        {
          predicate: (query) =>
            query.queryKey[0] === 'comments' && query.queryKey[1] === vars.postId,
        },
        (old) =>
          old
            ? {
                ...old,
                pages: old.pages.map((page) =>
                  page.map((comment) =>
                    comment.id === vars.commentId ? { ...comment, body } : comment,
                  ),
                ),
              }
            : old,
      );
      return { previous, account: captureProfileAccount() };
    },
    onError: (_error, _vars, context) => {
      if (!isCurrentMember() || !context?.account.isCurrent()) return;
      for (const [key, data] of context?.previous ?? []) client.setQueryData(key, data);
    },
    onSuccess: (_data, vars, context) => {
      if (!isCurrentMember()) return;
      if (context?.account.isCurrent()) settleCommentWindow(client, uid!, vars.postId, { kind: 'edit', id: vars.commentId, body: vars.body.trim() });
      void client.invalidateQueries(
        {
          predicate: (query) =>
            query.queryKey[0] === 'comments' && query.queryKey[1] === vars.postId,
          refetchType: 'active',
        },
        { cancelRefetch: false },
      );
    },
  });
  return { ...mutation, uncertain: intent.uncertain, pendingInput: intent.pendingInput };
}

export function useDeleteComment() {
  const client = useQueryClient();
  const uid = useAuthStore((s) => s.session?.user?.id);
  const isCurrentMember = () => !!uid && useAuthStore.getState().session?.user.id === uid;
  return useMutation({
    mutationKey: ['deleteComment', uid],
    mutationFn: async (vars: {
      postId: string;
      commentId: string;
      feedAudience: FeedAudience;
      commandId?: string;
    }) => {
      if (!isCurrentMember()) throw new Error('Not authenticated');
      vars.commandId ??= newCommandId('comment-delete');
      const { error } = await executeCommand('delete_comment', {
        p_comment_id: vars.commentId,
        p_idempotency_key: vars.commandId,
      });
      if (error) throw error;
    },
    onMutate: (vars) => {
      if (!isCurrentMember()) return undefined;
      const comments = client.getQueriesData<InfiniteData<Comment[]>>({
        predicate: (query) => query.queryKey[0] === 'comments' && query.queryKey[1] === vars.postId,
      });
      const feeds = client.getQueriesData<InfiniteData<Post[]>>({
        predicate: (query) => query.queryKey[0] === 'feed',
      });
      const posts = client.getQueriesData<Post | null>({
        predicate: (query) => query.queryKey[0] === 'post' && query.queryKey[1] === vars.postId,
      });
      void client.cancelQueries(
        {
          predicate: (query) =>
            (query.queryKey[0] === 'comments' && query.queryKey[1] === vars.postId) ||
            query.queryKey[0] === 'feed' ||
            (query.queryKey[0] === 'post' && query.queryKey[1] === vars.postId),
        },
        { revert: false, silent: true },
      );
      client.setQueriesData<InfiniteData<Comment[]>>(
        {
          predicate: (query) =>
            query.queryKey[0] === 'comments' && query.queryKey[1] === vars.postId,
        },
        (old) =>
          old
            ? {
                ...old,
                pages: old.pages.map((page) =>
                  page.filter((comment) => comment.id !== vars.commentId),
                ),
              }
            : old,
      );
      client.setQueriesData<InfiniteData<Post[]>>(
        { predicate: (query) => query.queryKey[0] === 'feed' },
        (old) =>
          mapInfinitePosts(old, vars.postId, (post) => ({
            ...post,
            comment_count: Math.max(0, post.comment_count - 1),
          })),
      );
      client.setQueriesData<Post | null>(
        { predicate: (query) => query.queryKey[0] === 'post' && query.queryKey[1] === vars.postId },
        (old) => (old ? { ...old, comment_count: Math.max(0, old.comment_count - 1) } : old),
      );
      return { comments, feeds, posts, account: captureProfileAccount() };
    },
    onError: (_error, _vars, context) => {
      if (!isCurrentMember()) return;
      for (const [key, data] of context?.comments ?? []) client.setQueryData(key, data);
      for (const [key, data] of context?.feeds ?? []) client.setQueryData(key, data);
      for (const [key, data] of context?.posts ?? []) client.setQueryData(key, data);
    },
    onSuccess: (_data, vars, context) => {
      if (!isCurrentMember()) return;
      if (context?.account.isCurrent()) settleCommentWindow(client, uid!, vars.postId, { kind: 'delete', id: vars.commentId });
      void refreshPostEngagement(client, vars.postId, vars.feedAudience).catch((error) => {
        if (__DEV__) console.warn('[comments] delete reconciliation failed', error);
      });
      void client.invalidateQueries(
        {
          predicate: (query) =>
            query.queryKey[0] === 'comments' && query.queryKey[1] === vars.postId,
          refetchType: 'active',
        },
        { cancelRefetch: false },
      );
    },
  });
}
