import dayjs from 'dayjs';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { firstFollowUpDate, lastFollowUpDate, validFollowUpDate } from './report-date';

export function ReportFollowUp({
  value,
  change,
  disabled,
}: {
  value: string;
  change: (value: string) => void;
  disabled: boolean;
}) {
  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <DatePicker
        label="Follow-up date (optional)"
        value={value ? dayjs(value, 'YYYY-MM-DD', true) : null}
        minDate={firstFollowUpDate}
        maxDate={lastFollowUpDate}
        disabled={disabled}
        onChange={(date) =>
          change(date === null ? '' : date.isValid() ? date.format('YYYY-MM-DD') : 'invalid')
        }
        slotProps={{
          field: { clearable: true },
          textField: {
            fullWidth: true,
            error: !validFollowUpDate(value),
            helperText: validFollowUpDate(value)
              ? 'Manual follow-up. This does not pause a removal deadline.'
              : 'Enter a valid date between 1900 and 2099, or clear it.',
          },
        }}
      />
    </LocalizationProvider>
  );
}
