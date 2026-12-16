import { useId } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Avatar,
  Box,
  Button,
  Divider,
  List,
  ListItem,
  ListItemAvatar,
  Stack,
  Typography,
} from '@mui/material';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import type { ReportInformation } from '../../../../../contracts/reportConversation';

function Timestamp({ value }: { value: string }) {
  return (
    <Typography
      component="time"
      dateTime={value}
      title={new Date(value).toLocaleString()}
      variant="caption"
      color="text.secondary"
    >
      {new Date(value).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })}
    </Typography>
  );
}

function Exchange({ row, reporter }: { row: ReportInformation; reporter: string }) {
  const messages = [
    { id: 'request', name: 'Doji moderation', at: row.created_at, text: row.question },
    ...(row.response !== null && row.responded_at
      ? [
          {
            id: 'response',
            name: reporter,
            at: row.responded_at,
            text: row.response,
          },
        ]
      : []),
  ];
  return (
    <List disablePadding aria-label="Exchange messages">
      {messages.map((message) => (
        <ListItem key={message.id} disableGutters alignItems="flex-start" sx={{ py: 1.5 }}>
          <ListItemAvatar sx={{ minWidth: 44, mt: 0 }}>
            <Avatar sx={{ width: 32, height: 32, fontSize: 13 }}>
              {message.id === 'request' ? (
                <ShieldOutlined fontSize="small" />
              ) : (
                reporter
                  .trim()
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')
                  .toUpperCase()
              )}
            </Avatar>
          </ListItemAvatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Stack
              direction="row"
              sx={{ gap: 1.5, alignItems: 'baseline', flexWrap: 'wrap', mb: 0.75 }}
            >
              <Typography variant="subtitle2" component="span">
                {message.name}
              </Typography>
              <Timestamp value={message.at} />
            </Stack>
            <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.7 }}>
              {message.text}
            </Typography>
          </Box>
        </ListItem>
      ))}
    </List>
  );
}

export function ReportConversationHistory({
  rows,
  waiting,
  reporter,
  hasMore,
  loadingMore,
  loadMore,
}: {
  rows: ReportInformation[];
  waiting: boolean;
  reporter: string;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore(): void;
}) {
  const id = useId();
  const [latest, ...earlier] = [...rows].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || b.id.localeCompare(a.id),
  );
  if (!latest) return <Typography color="text.secondary">No information requests.</Typography>;
  return (
    <Box
      role="region"
      aria-label="Reporter message thread"
      tabIndex={0}
      sx={{
        maxHeight: 'clamp(300px, 52vh, 540px)',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        scrollbarGutter: 'stable',
        px: 1,
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
      }}
    >
      <Stack
        direction="row"
        sx={{
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
          mb: 1,
        }}
      >
        <Typography variant="subtitle2" component="h3">
          Latest exchange
        </Typography>
        <Typography variant="body2" color={waiting ? 'warning.main' : 'text.secondary'}>
          {waiting
            ? 'Awaiting response'
            : latest.response !== null
              ? 'Response received'
              : 'No response yet'}
        </Typography>
      </Stack>
      <Exchange row={latest} reporter={reporter} />
      {earlier.length > 0 && <Divider sx={{ my: 2 }} />}
      {earlier.map((row) => (
        <Accordion key={row.id} disableGutters elevation={0}>
          <AccordionSummary
            expandIcon={<ExpandMoreRounded />}
            id={`${id}-${row.id}-summary`}
            aria-controls={`${id}-${row.id}-content`}
          >
            <Stack direction="row" sx={{ gap: 2, alignItems: 'baseline', flexWrap: 'wrap' }}>
              <Typography variant="subtitle2" component="span">
                Earlier exchange
              </Typography>
              <Timestamp value={row.created_at} />
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            <Exchange row={row} reporter={reporter} />
          </AccordionDetails>
        </Accordion>
      ))}
      {hasMore && (
        <Box sx={{ pt: 2 }}>
          <Button variant="outlined" disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? 'Loading earlier requests…' : 'Load earlier requests'}
          </Button>
        </Box>
      )}
    </Box>
  );
}
