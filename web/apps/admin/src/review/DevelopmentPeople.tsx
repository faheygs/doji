import { useEffect,useState } from 'react';
import { Link,useParams,useSearchParams } from 'react-router-dom';
import { Alert,Button,Link as MuiLink,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TablePagination,TableRow,TextField,ToggleButton,ToggleButtonGroup,Typography } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Heading,Person } from '../workspace/RecordPrimitives';
import { useDirectory,useWorkInformation } from './employeeDirectoryState';
import { EmployeeWorkInformation } from './EmployeeWorkInformation';

export function DevelopmentDirectory({controller}:{controller:EmployeeSessionController}){
 const [params,setParams]=useSearchParams(),hierarchy=params.get('view')==='hierarchy',manager=params.get('manager');
 const [search,setSearch]=useState(''),[term,setTerm]=useState(''),[cursors,setCursors]=useState<(string|null)[]>([null]);
 useEffect(()=>{
  if(search.trim()===term)return;
  const timer=setTimeout(()=>{setTerm(search.trim());setCursors([null]);},250);
  return()=>clearTimeout(timer);
 },[search,term]);
 const {query,permitted,data}=useDirectory(controller,{search:term,after:cursors.at(-1)??null,view:hierarchy?'reports':'all',manager});
 const managerRead=useWorkInformation(controller,hierarchy&&manager?manager:'');
 const rows=data?.items??[],navigating=(query.isPending&&query.fetchStatus!=='paused')||search.trim()!==term;
 const changeView=(view:string,id?:string)=>{setCursors([null]);setSearch('');setTerm('');setParams(view==='hierarchy'?{view,...(id?{manager:id}:{})}:{});};
 return <Stack spacing={2.5}>
  <Heading title="Employee directory" description="Find a teammate and their work information." action={<ToggleButtonGroup exclusive value={hierarchy?'hierarchy':'table'} aria-label="Directory view" onChange={(_,v:string|null)=>{if(v)changeView(v);}}>
   <ToggleButton value="table">Table</ToggleButton><ToggleButton value="hierarchy">Reporting lines</ToggleButton>
  </ToggleButtonGroup>}/>
  {!permitted?<Alert severity="info">Employee directory is not available.</Alert>:<>
   <TextField label="Search employees" value={search} onChange={e=>setSearch(e.target.value)} slotProps={{htmlInput:{maxLength:160}}} sx={{width:{xs:'100%',sm:420}}}/>
   {hierarchy&&<Stack direction="row" spacing={1.5} useFlexGap sx={{alignItems:'center',flexWrap:'wrap'}}>
    {manager&&<Button onClick={()=>changeView('hierarchy')}>Top level</Button>}
    <Typography variant="h6">{manager?`Reports to ${managerRead.data?.name??'selected employee'}`:'No manager assigned'}</Typography>
    {managerRead.query.isError&&<Button onClick={()=>void managerRead.query.refetch()}>Retry manager</Button>}
    {managerRead.data?.managerId&&<Button onClick={()=>changeView('hierarchy',managerRead.data!.managerId!)}>Up one level</Button>}
   </Stack>}
   {query.isError&&<Alert severity="error" action={<Button onClick={()=>void query.refetch({cancelRefetch:false})}>Retry</Button>}>Employee directory could not be loaded.{data?' Showing the last loaded employees.':''}</Alert>}
   {query.fetchStatus==='paused'&&<Alert severity="warning">Offline. Reconnect to update the directory.</Alert>}
   {query.isFetching&&!query.isPending&&<Typography role="status" variant="body2" color="text.secondary">Updating directory…</Typography>}
   <Paper variant="outlined"><TableContainer><Table aria-label="Employee directory">
    <TableHead><TableRow><TableCell>Employee</TableCell><TableCell>Team / job title</TableCell><TableCell>Reports to</TableCell>{hierarchy&&<TableCell>Reporting lines</TableCell>}</TableRow></TableHead>
    <TableBody>{navigating?<TableRow><TableCell colSpan={4} sx={{py:4}}><Typography role="status">Loading employees…</Typography></TableCell></TableRow>:rows.map(row=><TableRow key={row.id} hover>
     <TableCell><MuiLink component={Link} to={'/employee/directory/'+row.id}><Person name={row.name} secondary={row.email}/></MuiLink></TableCell>
     <TableCell><Typography variant="body2">{row.team||'Not set'}</Typography><Typography variant="body2" color="text.secondary">{row.title||'Not set'}</Typography></TableCell>
     <TableCell>{row.managerId?<MuiLink component={Link} to={'/employee/directory/'+row.managerId}>{row.managerName||'Employee'}</MuiLink>:'Not assigned'}</TableCell>
     {hierarchy&&<TableCell><Button onClick={()=>changeView('hierarchy',row.id)}>View direct reports</Button></TableCell>}
    </TableRow>)}
    {!navigating&&!rows.length&&query.isSuccess&&<TableRow><TableCell colSpan={4} sx={{py:4}}><Typography>{term?'No matching employees.':hierarchy?'No direct reports.':'No active employees yet.'}</Typography></TableCell></TableRow>}
    </TableBody>
   </Table></TableContainer>
   {data&&<TablePagination component="div" count={data.hasMore?-1:(cursors.length-1)*20+rows.length} page={cursors.length-1} rowsPerPage={20} rowsPerPageOptions={[20]}
    onPageChange={(_,next)=>setCursors(previous=>next<previous.length-1?previous.slice(0,-1):data.hasMore&&rows.at(-1)?[...previous,rows.at(-1)!.id]:previous)}
    slotProps={{actions:{nextButton:{disabled:!data.hasMore||query.isFetching||query.isError||navigating},previousButton:{disabled:cursors.length===1||query.isFetching||navigating}}}}/>}
   </Paper>
  </>}
 </Stack>;
}
export function DevelopmentEmployeeDetail({controller}:{controller:EmployeeSessionController}){
 const {id}=useParams();
 return <Stack spacing={3}><Button component={Link} to="/employee/directory" sx={{alignSelf:'flex-start'}}>Back</Button>
  <Heading title="Employee" description="Work details and reporting relationships."/>
  <EmployeeWorkInformation controller={controller} id={id??''}/>
 </Stack>;
}
