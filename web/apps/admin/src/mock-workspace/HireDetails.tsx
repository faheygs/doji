import { useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import { useMock } from './state';
import type { Employee } from './model';
import type { Hire, HireDraft } from './hiring';
import { HireFields } from './HireFields';

export function HireDetails({ employee, hire }: { employee: Employee; hire: Hire }) {
  const { employees, updateEmployee, updateHire, setNotice } = useMock();
  const [draft, setDraft] = useState<HireDraft>({
    ...employee,
    managerUsername: employee.managerUsername ?? '',
    personalEmail: hire.personalEmail,
    startLocal: hire.startLocal,
    timeZone: hire.timeZone,
    owner: '',
    accepted: true,
  });
  return (
    <Stack
      spacing={3}
      component="form"
      onSubmit={(event) => {
        event.preventDefault();
        updateEmployee({
          ...employee,
          name: draft.name.trim(),
          team: draft.team.trim(),
          title: draft.title.trim(),
          managerUsername: draft.managerUsername,
          access: draft.access,
        });
        updateHire({
          ...hire,
          personalEmail: draft.personalEmail.trim(),
          startLocal: draft.startLocal,
          timeZone: draft.timeZone,
        });
        setNotice('Hire details saved in this preview only.');
      }}
    >
      <HireFields draft={draft} onChange={setDraft} employees={employees} />
      <Alert severity="info">
        Photo is optional. Mailbox confirmation is a first-day task, not an access prerequisite.
      </Alert>
      <Button variant="contained" type="submit" sx={{ alignSelf: 'flex-start' }}>
        Save hire details
      </Button>
    </Stack>
  );
}
