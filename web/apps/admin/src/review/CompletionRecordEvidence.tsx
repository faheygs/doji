import { Fragment } from 'react';
import {
  Box,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { CompletionRecord } from '../../../../packages/portal-data/src/completion-investigation';
import { observation } from '../connected/OperationsTables';

export function CompletionRecordEvidence({
  data,
  event,
}: {
  data: CompletionRecord;
  event: string;
}) {
  const details = [
    ['Doji ID', event],
    ['Completion ID', data.participant_id],
    ['Account ID', data.account_id],
    ['Completed', data.completed_at ? observation(data.completed_at) : 'Time unavailable'],
    [
      'Receipt',
      data.receipt_amount === null ? 'Not found / not verified' : `${data.receipt_amount} Sparks`,
    ],
    ['Ledger reference', data.ledger_reference],
  ];
  return (
    <Stack spacing={1.5} sx={{ overflowWrap: 'anywhere' }}>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'auto 1fr' },
          gap: 1,
          '& dd': { m: 0 },
        }}
      >
        {details.map(([label, value]) => (
          <Fragment key={label}>
            <Typography component="dt" color="text.secondary">
              {label}
            </Typography>
            <Typography component="dd">{value}</Typography>
          </Fragment>
        ))}
      </Box>
      {data.ledger.length ? (
        <TableContainer>
          <Table size="small" aria-label="Reward ledger evidence">
            <TableHead>
              <TableRow>
                <TableCell>Ledger entry</TableCell>
                <TableCell align="right">Sparks</TableCell>
                <TableCell>Reason</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.ledger.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>{entry.id}</TableCell>
                  <TableCell align="right">{entry.amount}</TableCell>
                  <TableCell>
                    {entry.reason === 'challenge_complete' ? 'Completion' : 'Other'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography variant="body2">No ledger evidence in this observation.</Typography>
      )}
      {data.ledger.length === 2 && (
        <Typography variant="caption" color="text.secondary">
          Two matching ledger entries shown; additional entries are not inspected.
        </Typography>
      )}
    </Stack>
  );
}
