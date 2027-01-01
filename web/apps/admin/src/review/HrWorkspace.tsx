import { Link, Route, Routes, useParams } from 'react-router-dom';
import { Alert, Button, Stack } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Heading, Section } from '../workspace/RecordPrimitives';
import { HrRecordPage } from './HrRecordPage';
import { HrTablePage } from './HrTablePage';
import type { HrKind } from '@doji/portal-data/employee-hr';
function RecordRoute({controller,kind}:{controller:EmployeeSessionController;kind:HrKind}) {
  const {id=''}=useParams();
  if(!(kind==='onboarding'&&id==='new')&&!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))return <Alert severity="error">Record unavailable.</Alert>;
  return <HrRecordPage key={kind+id} controller={controller} kind={kind} id={id}/>;
}
export default function HrWorkspace({controller}:{controller:EmployeeSessionController}) {
  return <Routes>
    <Route index element={<Stack spacing={3}><Heading title="HR" description="Prepare new hires and keep employee work details current."/>
      <Section title="Onboarding"><Stack direction="row" spacing={2}><Button component={Link} to="/hr/my-work" variant="contained">My onboarding work</Button><Button component={Link} to="/hr/onboarding">All onboarding</Button></Stack></Section>
      <Section title="Employees"><Stack direction="row" spacing={2}><Button component={Link} to="/hr/directory">Employee records</Button><Button component={Link} to="/hr/directory?view=hierarchy">Reporting lines</Button></Stack></Section>
    </Stack>}/>
    <Route path="my-work" element={<HrTablePage key="mine" controller={controller} kind="onboarding" mine/>}/>
    <Route path="work" element={<HrTablePage key="all" controller={controller} kind="onboarding"/>}/>
    <Route path="onboarding" element={<HrTablePage key="onboarding" controller={controller} kind="onboarding"/>}/>
    <Route path="onboarding/:id" element={<RecordRoute controller={controller} kind="onboarding"/>}/>
    <Route path="directory" element={<HrTablePage key="employees" controller={controller} kind="employee"/>}/>
    <Route path="directory/:id" element={<RecordRoute controller={controller} kind="employee"/>}/>
    <Route path="*" element={<Alert severity="info">Account setup is not enabled. Manage the onboarding record instead.</Alert>}/>
  </Routes>;
}
