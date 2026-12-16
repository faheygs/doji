import { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Alert, Button, LinearProgress, Stack, Typography } from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import { Section } from '../workspace/RecordPrimitives';
import { reportConversationClient } from './report-conversation-client';
import { RelatedCaseBrowser } from './RelatedCaseBrowser';
import {
  firstHistoryPage,
  historyKinds,
  relatedCases,
  type HistoryCursors,
} from './related-report-history';

export function ReportUserHistory({
  controller,
  item,
  active,
}: {
  controller: EmployeeSessionController;
  item: ModerationRecord;
  active: boolean;
}) {
  const state = controller.getSnapshot(),
    session = state.session!;
  const client = useMemo(() => reportConversationClient(controller), [controller]);
  const query = useInfiniteQuery({
    queryKey: portalKey(session, 'safety', { relatedCases: item.report.id, contextVersion: '2' }),
    initialPageParam: firstHistoryPage,
    queryFn: async ({ pageParam, signal }) => {
      // Each existing read stays bounded. Never treat an unfinished category as absent.
      const streams = await Promise.all(
        historyKinds.map(async (kind) => {
          const cursor = pageParam[kind];
          const page =
            cursor === false
              ? { items: [], hasMore: false }
              : await client.history(
                  item.report.id,
                  item.report.subject?.id ?? null,
                  kind,
                  20,
                  cursor,
                  signal,
                );
          const last = page.items.at(-1);
          return {
            kind,
            items: page.items.map((row) => ({ ...row, kind })),
            next: page.hasMore && last ? { at: last.at, id: last.id } : (false as const),
          };
        }),
      );
      return {
        events: streams.flatMap((stream) => stream.items),
        next: Object.fromEntries(
          streams.map((stream) => [stream.kind, stream.next]),
        ) as HistoryCursors,
      };
    },
    getNextPageParam: (page) =>
      historyKinds.some((kind) => page.next[kind] !== false) ? page.next : undefined,
    enabled: active && state.phase === 'ready' && !!state.operator?.capabilities.moderation_read,
    refetchOnMount: 'always',
  });
  const groups = query.isError
    ? []
    : relatedCases(query.data?.pages.flatMap((page) => page.events) ?? [], item.report.id);
  return (
    <Section title="Related cases">
      <Stack spacing={2} aria-busy={query.isFetching}>
        {query.isFetching && <LinearProgress aria-label="Loading related cases" />}
        {query.isError ? (
          <Alert
            severity="error"
            action={
              <Button
                variant="outlined"
                onClick={() =>
                  void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
                }
              >
                Retry
              </Button>
            }
          >
            Related cases couldn’t be loaded.
          </Alert>
        ) : !query.data ? (
          <Typography color="text.secondary">Loading related cases…</Typography>
        ) : groups.length === 0 ? (
          <Typography color="text.secondary">
            {query.hasNextPage
              ? 'No other cases in the loaded history.'
              : 'No other cases found for this account.'}
          </Typography>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary">
              Earlier reports, decisions and appeal outcomes for this account—not findings on the
              current report.
            </Typography>
            <RelatedCaseBrowser groups={groups} complete={!query.hasNextPage} />
          </>
        )}
        {!query.isError && query.hasNextPage && (
          <>
            <Typography variant="caption" color="text.secondary">
              Earlier case activity is not loaded yet.
            </Typography>
            <Button
              variant="outlined"
              disabled={query.isFetching}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? 'Loading…' : 'Load earlier activity'}
            </Button>
          </>
        )}
      </Stack>
    </Section>
  );
}
