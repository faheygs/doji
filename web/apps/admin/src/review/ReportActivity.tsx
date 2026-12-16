import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  List,
  ListItem,
  Stack,
  TablePagination,
  Typography,
} from '@mui/material';
import type { ModerationRecord } from '@doji/portal-data/moderation-record';
import type { ConversationPresentation } from './ReportConversationPanel';
import { Person, Section } from '../workspace/RecordPrimitives';
import { readable, reportTime } from './ReportReview';

const labels: Record<string, string> = {
  'report.assigned': 'Assigned',
  'report.reassigned': 'Reassigned',
  'report.information_requested': 'Information requested',
  'report.workflow_escalated': 'Review escalated',
  'report.set_priority': 'Priority changed',
  'report.reopened': 'Review reopened',
  'report.reclosed': 'Follow-up review closed',
};

export function ReportActivity({
  item,
  information,
  openConversation,
  title = 'Record activity',
}: {
  item: ModerationRecord;
  information: ConversationPresentation['information'];
  openConversation?(): void;
  title?: string;
}) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const { workflow, access } = item.report.history;
  // Requests already exist in the staff audit. Member responses are durable
  // conversation events, not staff audit entries; never invent a staff actor.
  const entries = [
    ...(item.report.systemObservation
      ? [
          {
            id: 'system-flag',
            at: item.report.summary.created_at,
            label: 'Flagged for review',
            actor: 'System',
            reason: item.report.systemObservation.content?.label ?? 'Repeated comment activity',
            conversation: false,
          },
        ]
      : []),
    ...(workflow ?? []).map((entry, index) => ({
      ...entry,
      id: `audit-${index}`,
      label: labels[entry.action] || readable(entry.action),
      conversation: entry.action === 'report.information_requested',
    })),
    ...information.rows
      .filter((row) => row.responded_at !== null)
      .map((row) => ({
        id: `response-${row.id}`,
        at: row.responded_at,
        label: 'Reporter responded',
        actor: item.report.reporter?.label || 'Reporter',
        reason: '',
        conversation: true,
      })),
  ].sort((a, b) => (Date.parse(b.at ?? '') || 0) - (Date.parse(a.at ?? '') || 0));
  const currentPage = Math.min(page, Math.max(0, Math.ceil(entries.length / pageSize) - 1));
  return (
    <Stack spacing={3}>
      <Section title={title}>
        <Stack spacing={2}>
          {workflow === null && (
            <Alert severity="info">Staff action history is unavailable in this response.</Alert>
          )}
          {workflow?.length === 50 && (
            <Typography color="text.secondary">
              Latest 50 staff actions. Earlier actions may remain in the audit log.
            </Typography>
          )}
          {information.unavailable && (
            <Alert severity="warning">
              Reporter response activity is unavailable while the conversation cannot be loaded.
            </Alert>
          )}
          {information.hasMore && (
            <Typography color="text.secondary">
              Response events cover the loaded exchanges. Load earlier requests in Review to include
              older responses.
            </Typography>
          )}
          {!entries.length && workflow !== null && !information.unavailable && (
            <Typography color="text.secondary">
              No review actions yet. Assignments, decisions and reporter responses will appear here.
            </Typography>
          )}
          <List disablePadding aria-label="Record activity">
            {entries.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((entry) => (
              <ListItem key={entry.id} disableGutters divider sx={{ py: 2 }}>
                <Box sx={{ width: '100%', minWidth: 0 }}>
                  <Stack
                    direction="row"
                    sx={{
                      gap: 2,
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                    }}
                  >
                    <Typography component="p" variant="subtitle1" sx={{ fontWeight: 650 }}>
                      {entry.label}
                    </Typography>
                    <Typography
                      component="time"
                      dateTime={entry.at ?? undefined}
                      variant="body2"
                      color="text.secondary"
                    >
                      {reportTime(entry.at)}
                    </Typography>
                  </Stack>
                  <Box sx={{ mt: 1 }}>
                    <Person name={entry.actor} />
                  </Box>
                  {entry.reason && (
                    <Typography sx={{ mt: 1, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {entry.reason}
                    </Typography>
                  )}
                  {entry.conversation && openConversation && (
                    <Button
                      variant="outlined"
                      size="small"
                      sx={{ mt: 1.5 }}
                      onClick={openConversation}
                    >
                      Open Review
                    </Button>
                  )}
                </Box>
              </ListItem>
            ))}
          </List>
          {!!entries.length && (
            <TablePagination
              component="div"
              count={entries.length}
              page={currentPage}
              rowsPerPage={pageSize}
              rowsPerPageOptions={[5, 10, 20]}
              onPageChange={(_, next) => setPage(next)}
              onRowsPerPageChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(0);
              }}
            />
          )}
        </Stack>
      </Section>
      <Section title="Evidence access">
        {access ? (
          <Stack spacing={1}>
            <Typography>{access.count} recorded evidence views</Typography>
            {access.count > 0 && (
              <Typography color="text.secondary">
                Last viewed {reportTime(access.at)} · {access.actor}
              </Typography>
            )}
          </Stack>
        ) : (
          <Typography color="text.secondary">Evidence-access summary unavailable.</Typography>
        )}
      </Section>
    </Stack>
  );
}
