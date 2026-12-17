import { useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Box, Button, List, ListItemButton, Paper, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { portalKey } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readEmployeeAccess, type AccessInput } from '@doji/portal-data/employee-access';
import { Person, Section } from '../workspace/RecordPrimitives';
import { AccessChangeDialog, pendingAccess, type AccessDraft } from './AccessChangeDialog';
import { EmployeeAccessEditor } from './EmployeeAccessEditor';
import { EmployeeGroupEditor } from './EmployeeGroupEditor';
import { EmployeeGroups, groupPath, groupsPath, employeePath } from './EmployeeGroups';
import { EmployeeMemberships } from './EmployeeMemberships';
import { useGroupSave } from './useGroupSave';
import { EmployeeSearchStatus, useAccessEmployees } from './useAccessEmployees';

export function AdministrationAccess({ controller }: { controller: EmployeeSessionController }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const permitted = state.operator?.capabilities.operator_manage === true;
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const groupId = pathname.startsWith('/administration/access/groups/') ? pathname.slice('/administration/access/groups/'.length) : '';
  const employeeId = pathname.startsWith('/administration/access/employees/') ? pathname.slice('/administration/access/employees/'.length) : '';
  const tab = params.get('tab') === 'groups' ? 1 : 0;
  const [revision, setRevision] = useState(0);
  const [accessRevision, setAccessRevision] = useState(0);
  const [dialog, setDialog] = useState<{ draft: AccessDraft | null; title: string } | null>(null);
  const [notice, setNotice] = useState('');
  const query = useQuery({
    queryKey: state.session ? portalKey(state.session, 'team', { view: 'access' }) : ['denied-access'],
    enabled: permitted && !!state.session && controller.employeeAccessEnabled,
    queryFn: ({ signal }) => readEmployeeAccess(controller, signal),
  });
  const data = permitted && state.phase === 'ready' ? query.data : undefined;
  const directory = useAccessEmployees(controller);
  const employeeDirectory = useAccessEmployees(employeeId ? controller : undefined, employeeId ? [employeeId] : []);
  const employee = permitted && state.phase === 'ready' ? employeeDirectory.employees.find(e => e.id === employeeId) : undefined;
  const group = data?.groups.find(g => g.id === groupId);
  const saved = async (input: AccessInput) => {
    setNotice('Saved.'); setRevision(v => v + 1);
    if (state.cache && state.session) await state.cache.invalidateQueries({ queryKey: ['portal', state.session.realm, state.session.subject, state.session.epoch, 'team'] }, { cancelRefetch: false });
    if (input.action === 'replace' || input.action === 'disable') { setAccessRevision(value => value + 1); await controller.restore(); }
    if (input.action === 'create-group' && controller.getSnapshot().session === state.session) navigate(groupPath(input.target), { replace: true });
  };
  const groupSave = useGroupSave(controller, saved);
  const pending = pendingAccess(controller);
  const blocked = !data || query.isError || query.fetchStatus === 'paused' || !!pending || groupSave.busy;
  const submit = (draft: AccessDraft, title: string) => { setNotice(''); setDialog({ draft, title }); };
  const submitGroup = (draft: AccessDraft) => { setNotice(''); void groupSave.save(draft); };
  const detail = !!groupId || !!employeeId;
  const ready = !!data && controller.employeeAccessEnabled;
  const matches = directory.employees;
  return <Stack spacing={3}>
    {detail && <Button component={Link} to={groupId ? groupsPath : '/administration/access'} variant="outlined" sx={{ alignSelf: 'flex-start' }}>Back</Button>}
    <Typography component="h1" variant="h4">{groupId ? groupId === 'new' ? 'Create group' : group?.name ?? 'Group' : employeeId ? employee?.name ?? 'Employee' : 'Access & groups'}</Typography>
    {employee && <Typography color="text.secondary">{employee.email}</Typography>}
    {!permitted ? <Alert severity="warning">Access-management permission required.</Alert> :
      !controller.employeeAccessEnabled ? <Alert severity="info">Access management is not enabled in this environment.</Alert> :
        query.fetchStatus === 'paused' ? <Alert severity="warning">Waiting for a connection.</Alert> :
          query.isError ? <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>Employee access could not be loaded.</Alert> :
            query.isPending ? <Typography role="status">Loading employee access…</Typography> : null}
    {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    {groupSave.error && <Alert severity="error">{groupSave.error}</Alert>}
    {pending && !dialog && !groupSave.busy && <Alert severity="warning" action={groupSave.retry ?
      <Button loading={groupSave.busy} onClick={() => void groupSave.save()}>Retry save</Button> :
      <Button onClick={() => setDialog({ draft: null, title: pending.title })}>Review retry</Button>}>A save is unconfirmed. Retry it before making another change.</Alert>}
    {!detail && <Tabs value={tab} onChange={(_, value: number) => { setNotice(''); setParams(value === 1 ? { tab: 'groups' } : {}); }} aria-label="Access management" sx={{ borderBottom: 1, borderColor: 'divider' }}>
      <Tab label="Employee access" id="access-tab" aria-controls="access-panel" />
      <Tab label="Groups" id="groups-tab" aria-controls="groups-panel" />
    </Tabs>}
    {ready && !detail && tab === 0 && <Stack role="tabpanel" id="access-panel" aria-labelledby="access-tab" spacing={2}>
      <TextField label="Search active employees" placeholder="Name or email" value={directory.search} onChange={event => directory.setSearch(event.target.value)} slotProps={{ htmlInput: { maxLength: 160 } }} sx={{ maxWidth: 480 }} />
      <EmployeeSearchStatus directory={directory} />
      <Paper variant="outlined"><List aria-label="Active employees" disablePadding>
        {matches.map(person => <ListItemButton key={person.id} component={Link} to={employeePath(person.id)} divider sx={{ px: 2, py: 1.5 }}>
          <Person name={person.name} secondary={person.email} />
        </ListItemButton>)}
      </List>{!matches.length && directory.query.isSuccess && !directory.searching && <Typography color="text.secondary" sx={{ p: 3 }}>{directory.search ? 'No matching employees.' : 'No active employees.'}</Typography>}</Paper>
    </Stack>}
    {ready && !detail && tab === 1 && <Stack role="tabpanel" id="groups-panel" aria-labelledby="groups-tab" spacing={2}>
      <Button component={Link} to={groupPath('new')} variant="contained" disabled={blocked} sx={{ alignSelf: 'flex-end' }}>Create New</Button>
      <EmployeeGroups groups={data.groups} />
    </Stack>}
    {ready && groupId && (group || groupId === 'new') && <Section title="Group details">
      <EmployeeGroupEditor key={`${groupId}:${revision}`} {...(group ? { group } : {})}
        employees={data.employees} blocked={blocked} busy={groupSave.busy} submit={submitGroup} controller={controller} />
    </Section>}
    {ready && employee && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, alignItems: 'start', gap: 3 }}>
      <Section title="Access"><EmployeeAccessEditor key={`${employee.id}:${accessRevision}`} employee={employee} blocked={blocked || employeeDirectory.query.isError || employeeDirectory.query.fetchStatus === 'paused'} submit={submit} /></Section>
      <Section title="Groups"><EmployeeMemberships employeeId={employee.id} groups={data.groups} blocked={blocked || employeeDirectory.query.isError || employeeDirectory.query.fetchStatus === 'paused' || employee.status !== 'active'} submit={submitGroup} /></Section>
    </Box>}
    {ready && employeeId && <EmployeeSearchStatus directory={employeeDirectory} />}
    {ready && ((groupId && groupId !== 'new' && !group) || (employeeId && employeeDirectory.query.isSuccess && !employee)) && <Alert severity="warning">This record is not available.</Alert>}
    {dialog && <AccessChangeDialog controller={controller} {...dialog} onClose={() => setDialog(null)} onSaved={saved} />}
  </Stack>;
}
