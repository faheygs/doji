import { useMemo } from 'react';
import { Link } from './navigation';
import { Button, Stack } from '@mui/material';
import { useMock } from './state';
import { Heading } from './Patterns';
import { onboardingGate } from './model';
import { hireReadiness } from './hiring';
import { RecordGrid } from './RecordGrid';
import { hireColumns } from './people-columns';

export function OnboardingList() {
  const { employees, hires, records } = useMock();
  const rows = useMemo(
    () =>
      employees
        .filter((e) => Boolean(hires[e.username]))
        .map((employee) => {
          const hire = hires[employee.username]!;
          const record = records.find((r) => r.id === hire.recordId)!;
          return {
            id: record.id,
            name: employee.name,
            status:
              employee.status === 'Disabled'
                ? 'Disabled'
                : onboardingGate(
                    hireReadiness(employee, hire) && hire.setup.completed === 4,
                    hire.setup.started,
                    hire.setup.failed,
                  ),
            start: hire.startLocal,
            zone: hire.timeZone,
            owner: record.owner ?? 'Unassigned',
            href: '/onboarding/' + employee.username,
          };
        }),
    [employees, hires, records],
  );
  return (
    <Stack data-table-page spacing={3}>
      <Heading
        title="Onboarding"
        description="Prepare accepted hires for their first day."
        action={
          <Button component={Link} to="/onboarding/new" variant="contained">
            New employee
          </Button>
        }
      />
      <RecordGrid label="Onboarding records" columns={hireColumns} rows={rows} />
    </Stack>
  );
}
