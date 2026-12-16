import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { type Dayjs } from 'dayjs';

export function RequestInformationDialog({
  open,
  busy,
  retry,
  question,
  followUp,
  message,
  allowed,
  setQuestion,
  setFollowUp,
  close,
  submit,
}: {
  open: boolean;
  busy: boolean;
  retry: boolean;
  question: string;
  followUp: Dayjs | null;
  message: string;
  allowed: boolean;
  setQuestion(value: string): void;
  setFollowUp(value: Dayjs | null): void;
  close(): void;
  submit(): void;
}) {
  const validDate =
    followUp === null || (followUp.isValid() && followUp.year() >= 1900 && followUp.year() <= 2099);
  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!busy) close();
      }}
      fullWidth
      maxWidth="sm"
      aria-labelledby="request-information-title"
      scroll="paper"
    >
      <DialogTitle id="request-information-title">Request information</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3} sx={{ pt: 1 }}>
          <TextField
            label="Information requested"
            required
            multiline
            minRows={4}
            value={question}
            disabled={busy || retry}
            onChange={(e) => setQuestion(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
            helperText="10–1,000 characters. Visible only to this report’s reporter. Do not include internal notes or other reporters’ information."
          />
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DatePicker
              label="Follow-up date (optional)"
              value={followUp}
              onChange={setFollowUp}
              disabled={busy || retry}
              minDate={dayjs('1900-01-01')}
              maxDate={dayjs('2099-12-31')}
              slotProps={{
                field: { clearable: true },
                textField: {
                  fullWidth: true,
                  helperText: 'Manual follow-up; existing deadlines stay unchanged.',
                },
              }}
            />
          </LocalizationProvider>
          {message && <Alert severity="warning">{message}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" disabled={busy} onClick={close}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={
            busy ||
            !allowed ||
            !validDate ||
            [...question.trim()].length < 10 ||
            [...question.trim()].length > 1000
          }
          onClick={submit}
        >
          {busy ? 'Submitting…' : retry ? 'Retry same request' : 'Request information'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
