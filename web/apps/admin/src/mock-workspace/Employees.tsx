import { useParams, useSearchParams } from 'react-router-dom';
import { useMemo } from 'react';
import { Link } from './navigation';
import { Box, Button, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useMock } from './state';
import { Heading, Person, Section } from './Patterns';
import { RecordGrid } from './RecordGrid';
import { directoryColumns } from './people-columns';
import { EmployeeHierarchy } from './EmployeeHierarchy';

export function Directory() {
  const { employees } = useMock();
  const [params, setParams] = useSearchParams();
  const hierarchy = params.get('view') === 'hierarchy';
  const active = useMemo(() => employees.filter((e) => e.status === 'Active'), [employees]);
  const rows = useMemo(() => active.map((employee) => ({
    ...employee, id: employee.username, href: '/directory/' + employee.username,
  })), [active]);
  return (
    <Stack data-table-page={hierarchy ? undefined : true} spacing={3}>
      <Heading title="Employee directory" description="Find a teammate and their work information."
        action={<ToggleButtonGroup exclusive value={hierarchy ? 'hierarchy' : 'table'} aria-label="Directory view"
          onChange={(_, view: string | null) => { if (view) setParams(view === 'hierarchy' ? { view } : {}); }}>
          <ToggleButton value="table">Table</ToggleButton>
          <ToggleButton value="hierarchy">Hierarchy</ToggleButton>
        </ToggleButtonGroup>}
      />
      {hierarchy
        ? <EmployeeHierarchy employees={active} query="view=hierarchy" />
        : <RecordGrid label="Employee directory" columns={directoryColumns} rows={rows} />}
    </Stack>
  );
}
export function EmployeeDetail() {
  const { username } = useParams();
  const [params] = useSearchParams();
  const { employees } = useMock();
  const employee = employees.find(e => e.username === username && e.status === 'Active');
  if (!employee) return <Heading title="Employee unavailable" description="This person is not in the active sample directory." />;
  return <Stack spacing={3}><Button component={Link} to={'/directory?' + params.toString()} sx={{ alignSelf: 'flex-start' }}>Back to directory</Button><Heading title={employee.name} description={'@' + employee.username} /><Section title="Work information"><Stack spacing={3}><Person name={employee.name} secondary={employee.title} size={64} /><Typography>{employee.username}@dojipro.com</Typography><Typography>{employee.team}</Typography>{employee.name !== 'Gavin Fahey' && <Box><Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Reports to</Typography><Person name="Gavin Fahey" /></Box>}</Stack></Section></Stack>;
}
