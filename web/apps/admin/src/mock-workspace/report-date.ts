import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);
export const firstFollowUpDate = dayjs('1900-01-01');
export const lastFollowUpDate = dayjs('2099-12-31');
export function validFollowUpDate(value: string) {
  if (!value) return true;
  const date = dayjs(value, 'YYYY-MM-DD', true);
  return (
    date.isValid() &&
    !date.isBefore(firstFollowUpDate, 'day') &&
    !date.isAfter(lastFollowUpDate, 'day')
  );
}
