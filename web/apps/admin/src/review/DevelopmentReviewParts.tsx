import { useId, useState, type ReactNode } from 'react';
import { Box, Button, Menu, MenuItem, Stack, Typography, Divider } from '@mui/material';
import ExpandMore from '@mui/icons-material/ExpandMore';

export const removalHistoryLabel = (action: string) =>
  (
    ({
      received: 'Request received',
      claim: 'Owner assigned',
      assigned: 'Assigned',
      reassigned: 'Reassigned',
      escalated: 'Urgent escalation recorded',
      reviewing: 'Review started or resumed',
      needs_information: 'Information requested',
      removed: 'Removal verified',
      not_actionable: 'Request closed',
      reopen: 'Request reopened',
      link_report: 'Moderation case linked',
      report_created: 'Reported content identified and preserved',
      requester_replied: 'Requester replied · review resumed',
    }) as Record<string, string>
  )[action] ?? action.replaceAll('_', ' ');

export function ReviewField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography component="div" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {children || 'Not supplied'}
      </Typography>
    </Box>
  );
}
export function ReviewMenu({
  choices,
  disabled = false,
  choose,
}: {
  choices: { value: string; label: string }[];
  disabled?: boolean;
  choose(value: string): void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const id = useId();
  return (
    <>
      <Button
        variant="contained"
        endIcon={<ExpandMore />}
        disabled={disabled || !choices.length}
        id={id + '-button'}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        aria-controls={anchor ? id : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        Actions
      </Button>
      <Menu
        id={id}
        anchorEl={anchor}
        open={!!anchor && !disabled}
        onClose={() => setAnchor(null)}
        slotProps={{ list: { 'aria-labelledby': id + '-button' } }}
      >
        {choices.map(({ value, label }) => (
          <MenuItem
            key={value}
            onClick={() => {
              setAnchor(null);
              choose(value);
            }}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
export function ReviewActivity({
  entries,
  limit,
  emptyMessage = 'No actions recorded yet.',
}: {
  entries: {
    id: string;
    title: string;
    at: string;
    note: string;
    response?: string;
    actor?: string | undefined;
  }[];
  limit: number;
  emptyMessage?: string;
}) {
  return (
    <Stack spacing={2} divider={<Divider />}>
      {!entries.length && <Typography>{emptyMessage}</Typography>}
      {entries.map((entry) => (
        <Box key={entry.id}>
          <Typography variant="subtitle1">{entry.title}</Typography>
          <Typography variant="caption" color="text.secondary">
            {new Date(entry.at).toLocaleString()}
            {entry.actor ? ` · ${entry.actor}` : ''}
          </Typography>
          {entry.note && <ReviewField label="Recorded reason">{entry.note}</ReviewField>}
          {entry.response && (
            <ReviewField label="Response to requester">{entry.response}</ReviewField>
          )}
        </Box>
      ))}
      {entries.length === limit && (
        <Typography variant="caption">Latest {limit} entries.</Typography>
      )}
    </Stack>
  );
}
