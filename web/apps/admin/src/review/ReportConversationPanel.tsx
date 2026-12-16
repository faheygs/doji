import { useMemo, useState, type ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import dayjs, { type Dayjs } from 'dayjs';
import { portalKey, invalidatePortalAreas } from '@doji/portal-data';
import type { ReportConversationProps } from '../connected/ReportConversationExtension';
import { reportConversationClient, pendingReportRequest } from './report-conversation-client';
import { ReportEscalation, type EscalationPresentation } from './ReportEscalation';
import { RequestInformationDialog } from './RequestInformationDialog';
import { ReportConversationHistory } from './ReportConversationHistory';
import type { ReportInformation } from '../../../../../contracts/reportConversation';
export type ConversationPresentation = EscalationPresentation & {
  mode: 'ready' | 'waiting' | 'unavailable';
  loading: boolean;
  history: ReactNode;
  openRequest(): void;
  canRequest: boolean;
  requestLabel: string;
  updatedAt: number;
  information: { rows: ReportInformation[]; unavailable: boolean; hasMore: boolean };
};

export function ReportConversationPanel({
  controller,
  item,
  children,
  render,
  blocked = false,
}: ReportConversationProps & {
  blocked?: boolean;
  render?: (view: ConversationPresentation) => ReactNode;
}) {
  const state = controller.getSnapshot(),
    session = state.session!;
  const client = useMemo(() => reportConversationClient(controller), [controller]);
  const pending = pendingReportRequest(controller);
  const ownPending =
    pending?.reportId === item.report.id && pending.kind === 'information' ? pending : undefined;
  const [open, setOpen] = useState(!!ownPending);
  const [question, setQuestion] = useState(ownPending?.question ?? '');
  const [followUp, setFollowUp] = useState<Dayjs | null>(
    ownPending?.followUp ? dayjs(ownPending.followUp) : null,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const query = useInfiniteQuery({
    queryKey: portalKey(session, 'safety', { reportConversation: item.report.id }),
    initialPageParam: undefined as { created_at: string; id: string } | undefined,
    queryFn: ({ signal, pageParam }) => client.read(item.report.id, signal, pageParam),
    getNextPageParam: (page) => (page.hasMore ? page.items.at(-1) : undefined),
    refetchOnMount: 'always',
  });
  const unavailable = query.isPending || query.isError;
  const waiting = query.data?.pages[0]?.waiting === true;
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  const allowed =
    !blocked &&
    !unavailable &&
    !pending &&
    !waiting &&
    item.report.summary.status === 'pending' &&
    item.report.assignedTo === state.operator?.user_id &&
    state.operator.capabilities.moderation_write &&
    !item.report.systemObservation &&
    !!item.report.reporter;
  async function submit() {
    if (busy || (!ownPending && !allowed)) return;
    setBusy(true);
    setMessage('');
    try {
      await client.request(
        item.report.id,
        ownPending?.question ?? question.trim(),
        ownPending?.followUp ?? (followUp ? followUp.format('YYYY-MM-DD') : null),
      );
      if (controller.getSnapshot().session !== session) return;
      setOpen(false);
      setQuestion('');
      setFollowUp(null);
      setMessage('Information request recorded.');
      await invalidatePortalAreas(state.cache!, session, ['work', 'safety', 'audit']).catch(
        () => {},
      );
    } catch {
      if (controller.getSnapshot().session === session)
        setMessage(
          pendingReportRequest(controller)
            ? 'Request unconfirmed. Retry the identical request; do not create another.'
            : 'Request was not accepted. Refresh the record before trying again.',
        );
    } finally {
      if (controller.getSnapshot().session === session) setBusy(false);
    }
  }
  const mode = unavailable ? 'unavailable' : waiting ? 'waiting' : 'ready';
  const canRequest = !item.report.systemObservation && (allowed || !!ownPending);
  const requestLabel = ownPending ? 'Retry information request' : 'Request information';
  const history = item.report.systemObservation ? (
    query.isError ? (
      <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
        Review workflow unavailable.
      </Alert>
    ) : null
  ) : !unavailable && !rows.length && !message ? null : (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6" component="h2">
          Reporter conversation
        </Typography>
        {query.isPending && <CircularProgress aria-label="Loading reporter conversation" />}
        {query.isError && (
          <Alert
            severity="error"
            action={<Button onClick={() => void query.refetch()}>Retry</Button>}
          >
            Reporter conversation unavailable.
          </Alert>
        )}
        {!unavailable && (
          <ReportConversationHistory
            rows={rows}
            waiting={waiting}
            reporter={item.report.reporter?.label || 'Reporter'}
            hasMore={!!query.hasNextPage}
            loadingMore={query.isFetchingNextPage}
            loadMore={() => void query.fetchNextPage()}
          />
        )}
        {message && (
          <Alert severity={pendingReportRequest(controller) ? 'warning' : 'info'}>{message}</Alert>
        )}
      </Stack>
    </Paper>
  );
  return (
    <>
      {render ? (
        <ReportEscalation
          controller={controller}
          item={item}
          unavailable={unavailable || blocked || busy || open}
          escalation={query.data?.pages[0]?.escalation ?? null}
          onUpdated={() => void query.refetch()}
          render={(escalation) =>
            render({
              ...escalation,
              mode,
              loading: query.isPending,
              history,
              canRequest:
                canRequest &&
                (!pendingReportRequest(controller) ||
                  pendingReportRequest(controller)?.kind === 'information'),
              requestLabel,
              openRequest: () => setOpen(true),
              updatedAt: query.dataUpdatedAt,
              information: {
                rows: unavailable ? [] : rows,
                unavailable: !item.report.systemObservation && unavailable,
                hasMore: !!query.hasNextPage,
              },
            })
          }
        />
      ) : (
        <>
          <ReportEscalation
            controller={controller}
            item={item}
            unavailable={unavailable || blocked}
            escalation={query.data?.pages[0]?.escalation ?? null}
            onUpdated={() => void query.refetch()}
          />
          {history}
          {canRequest && (
            <Button variant="outlined" onClick={() => setOpen(true)}>
              {requestLabel}
            </Button>
          )}
          {children(mode)}
        </>
      )}
      <RequestInformationDialog
        open={open}
        busy={busy}
        retry={!!ownPending}
        question={question}
        followUp={followUp}
        message={message}
        allowed={canRequest}
        setQuestion={setQuestion}
        setFollowUp={setFollowUp}
        close={() => setOpen(false)}
        submit={() => void submit()}
      />
    </>
  );
}
