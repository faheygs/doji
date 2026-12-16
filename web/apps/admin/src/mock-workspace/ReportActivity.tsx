import { useState } from 'react';
import { Alert, Button, Divider, Stack, TextField, Typography } from '@mui/material';
import { applyReportAction, blankReportDraft } from './report-model';
import type { WorkRecord } from './model';
import { useMock } from './state';
import { Person, Section } from './Patterns';

export function ReportActivity({ record }: { record: WorkRecord }) {
  const { viewer, updateRecord } = useMock();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  return (
    <Stack spacing={3}>
      <Section title="Internal notes">
        <Stack spacing={2}>
          <TextField
            label="Add a note (optional)"
            multiline
            minRows={3}
            fullWidth
            value={note}
            onChange={(e) => setNote(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
            helperText="Internal only. Notes are not a decision or a message to a member."
          />
          {error && <Alert severity="error">{error}</Alert>}
          <Button
            variant="contained"
            sx={{ alignSelf: 'flex-start' }}
            disabled={!note.trim() || record.owner !== viewer.name}
            onClick={() => {
              const next = applyReportAction(
                record,
                { ...blankReportDraft(), action: 'note', reason: note },
                viewer.name,
                viewer.admin,
                record.report!.revision,
                new Date().toISOString(),
              );
              if (next === record) {
                setError('The note was not saved. Check assignment and access.');
                return;
              }
              updateRecord(next);
              setNote('');
              setError('');
            }}
          >
            Add note
          </Button>
        </Stack>
      </Section>
      <Section title="Activity">
        <Stack spacing={2.5} divider={<Divider />}>
          {record.report!.events.map((event, index) => (
            <Stack key={event.at + index} spacing={1}>
              <Person name={event.actor} secondary={new Date(event.at).toLocaleString()} />
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {event.text}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Section>
    </Stack>
  );
}
