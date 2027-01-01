import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, Link as MuiLink, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TablePagination, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import type { HrKind, HrStatus } from '@doji/portal-data/employee-hr';
import { Heading, Person } from '../workspace/RecordPrimitives';
import { useHrPage, useHrRecord, useHrSession } from './hrState';

export const hrStatus=(value:string)=>({preparing:'Preparing',ready:'Ready for setup',cancelled:'Cancelled'}[value]??value);
export function HrTablePage({controller,kind,mine=false}:{controller:EmployeeSessionController;kind:HrKind;mine?:boolean}) {
  const {state,permitted}=useHrSession(controller);
  const [params,setParams]=useSearchParams();
  const hierarchy=kind==='employee'&&params.get('view')==='hierarchy',manager=params.get('manager');
  const [search,setSearch]=useState(''),[term,setTerm]=useState(''),[status,setStatus]=useState<'all'|HrStatus>('all');
  const [cursors,setCursors]=useState<(string|null)[]>([null]);
  useEffect(()=>{const timer=setTimeout(()=>{setTerm(search.trim());setCursors([null]);},250);return()=>clearTimeout(timer);},[search]);
  const query=useHrPage(controller,{kind,search:term,after:cursors.at(-1)??null,view:hierarchy?'reports':'all',
    manager,status,owner:mine?state.operator?.user_id??null:null});
  const managerRead=useHrRecord(controller,'employee',hierarchy&&manager?manager:'new');
  const data=permitted?query.data:undefined,rows=data?.items??[];
  const navigating=query.isPending||search.trim()!==term;
  const changeView=(view:string,id?:string)=>{setCursors([null]);setSearch('');setParams(view==='hierarchy'?{view,...(id?{manager:id}:{})}:{});};
  const title=kind==='employee'?'Employee records':mine?'My onboarding work':'Onboarding';
  return <Stack spacing={2.5}>
    <Heading title={title} description={kind==='employee'?'Work details and reporting relationships.':'Prepare and track accepted hires.'} action={kind==='onboarding'?<Button variant="contained" component={Link} to="/hr/onboarding/new" disabled={!permitted}>Create New</Button>:
      <ToggleButtonGroup exclusive value={hierarchy?'hierarchy':'table'} aria-label="Employee records view" onChange={(_,value:string|null)=>{if(value)changeView(value);}}>
        <ToggleButton value="table">Table</ToggleButton><ToggleButton value="hierarchy">Reporting lines</ToggleButton>
      </ToggleButtonGroup>} />
    {!permitted?<Alert severity="warning">HR administration access is required.</Alert>:<>
      <Stack direction={{xs:'column',sm:'row'}} spacing={2}>
        <TextField label={kind==='employee'?'Search employees':'Search onboarding'} value={search} onChange={e=>setSearch(e.target.value)}
          slotProps={{htmlInput:{maxLength:160}}} sx={{width:{xs:'100%',sm:420}}}/>
        {kind==='onboarding'&&<TextField select label="Status" value={status} sx={{minWidth:190}} onChange={e=>{setStatus(e.target.value as 'all'|HrStatus);setCursors([null]);}}>
          <MenuItem value="all">All statuses</MenuItem>{(['preparing','ready','cancelled'] as const).map(s=><MenuItem value={s} key={s}>{hrStatus(s)}</MenuItem>)}
        </TextField>}
      </Stack>
      {hierarchy&&<Stack direction="row" useFlexGap spacing={1.5} sx={{alignItems:'center',flexWrap:'wrap'}}>
        {manager&&<Button onClick={()=>changeView('hierarchy')}>Top level</Button>}
        <Typography variant="h6">{manager?`Reports to ${managerRead.data?.name??'selected employee'}`:'No manager assigned'}</Typography>
        {managerRead.isError&&<Button onClick={()=>void managerRead.refetch()}>Retry manager</Button>}
        {managerRead.data?.managerId&&<Button onClick={()=>changeView('hierarchy',managerRead.data!.managerId!)}>Up one level</Button>}
      </Stack>}
      {query.isError&&<Alert severity="error" action={<Button onClick={()=>void query.refetch()}>Retry</Button>}>HR records could not be loaded.{data?' Showing the last loaded records.':''}</Alert>}
      {query.fetchStatus==='paused'&&<Alert severity="warning">Offline. Reconnect to update these records.</Alert>}
      {query.isFetching&&!query.isPending&&<Typography role="status" variant="body2" color="text.secondary">Updating records…</Typography>}
      <Paper variant="outlined"><TableContainer><Table aria-label={title}>
        <TableHead><TableRow>
          {kind==='onboarding'&&<TableCell>Record ID</TableCell>}<TableCell>Employee</TableCell><TableCell>Team / job title</TableCell>
          {kind==='onboarding'?<><TableCell>Status</TableCell><TableCell>Start date</TableCell><TableCell>Owner</TableCell></>:
            <><TableCell>Reports to</TableCell>{hierarchy&&<TableCell>Reporting lines</TableCell>}</>}
        </TableRow></TableHead>
        <TableBody>{navigating?<TableRow><TableCell colSpan={6}><Typography role="status" sx={{py:3}}>Loading {kind==='employee'?'employees':'onboarding records'}…</Typography></TableCell></TableRow>:
          rows.map(row=><TableRow key={row.id} hover>
            {kind==='onboarding'&&<TableCell><MuiLink component={Link} to={'/hr/onboarding/'+row.id}>{row.recordId}</MuiLink></TableCell>}
            <TableCell><MuiLink component={Link} to={(kind==='employee'?'/hr/directory/':'/hr/onboarding/')+row.id}><Person name={row.name} {...(kind==='employee'?{secondary:row.email}:{})}/></MuiLink></TableCell>
            <TableCell><Typography variant="body2">{row.team||'Not set'}</Typography><Typography variant="body2" color="text.secondary">{row.title||'Not set'}</Typography></TableCell>
            {kind==='onboarding'?<><TableCell>{hrStatus(row.status)}</TableCell><TableCell>{row.startDate??'Not set'}</TableCell><TableCell>{row.ownerName}</TableCell></>:
              <><TableCell>{row.managerId?<MuiLink component={Link} to={'/hr/directory/'+row.managerId}>{row.managerName??'Employee'}</MuiLink>:'Not assigned'}</TableCell>
                {hierarchy&&<TableCell><Button onClick={()=>changeView('hierarchy',row.id)}>View direct reports</Button></TableCell>}</>}
          </TableRow>)}
          {!navigating&&!rows.length&&query.isSuccess&&<TableRow><TableCell colSpan={6} sx={{py:4}}><Typography>{search||status!=='all'?'No matching records.':hierarchy?'No direct reports.':kind==='employee'?'No active employees.':mine?'No onboarding records assigned to you.':'No onboarding records yet.'}</Typography></TableCell></TableRow>}
        </TableBody>
      </Table></TableContainer>
        {data&&<TablePagination component="div" count={data.hasMore?-1:(cursors.length-1)*50+rows.length} page={cursors.length-1} rowsPerPage={50} rowsPerPageOptions={[50]}
          onPageChange={(_,next)=>setCursors(previous=>next<previous.length-1?previous.slice(0,-1):data?.hasMore&&rows.at(-1)?[...previous,rows.at(-1)!.id]:previous)}
          slotProps={{actions:{nextButton:{disabled:!data?.hasMore||query.isFetching||query.isError||navigating},previousButton:{disabled:cursors.length===1||query.isFetching}}}}/>}
      </Paper>
    </>}
  </Stack>;
}
