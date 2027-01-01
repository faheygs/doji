import { Link } from 'react-router-dom';
import { Alert,Box,Button,Link as MuiLink,Stack,Typography } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { Person,Section } from '../workspace/RecordPrimitives';
import { useWorkInformation } from './employeeDirectoryState';
export function EmployeeWorkInformation({controller,id='self'}:{controller:EmployeeSessionController;id?:string}){
 const {query,permitted,data}=useWorkInformation(controller,id);
 return <Section title={id==='self'?'My work information':'Work information'}>
  {!permitted?<Typography color="text.secondary">Work information is not available.</Typography>:<Stack spacing={2}>
   {query.isError&&<Alert severity="error" action={<Button onClick={()=>void query.refetch({cancelRefetch:false})}>Retry</Button>}>Work information could not be loaded.{data?' Showing the last loaded details.':''}</Alert>}
   {query.fetchStatus==='paused'&&<Alert severity="warning">Offline. Reconnect to update work information.</Alert>}
   {query.isPending&&query.fetchStatus!=='paused'&&<Typography role="status">Loading work information…</Typography>}
   {query.isSuccess&&!data&&<Typography>This employee is no longer in the directory.</Typography>}
   {data&&<><Person name={data.name} size={48}/>
    <Box component="dl" sx={{m:0,display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2,minmax(0,1fr))'},gap:2.5}}>
     {[['Work email',data.email],['Team',data.team],['Job title',data.title]].map(([label,value])=><Box key={label}><Typography component="dt" variant="body2" color="text.secondary">{label}</Typography><Typography component="dd" sx={{m:0,overflowWrap:'anywhere'}}>{value||'Not set'}</Typography></Box>)}
     <Box><Typography component="dt" variant="body2" color="text.secondary">Reports to</Typography><Typography component="dd" sx={{m:0}}>{data.managerId?<MuiLink component={Link} to={'/employee/directory/'+data.managerId}>{data.managerName||'Employee'}</MuiLink>:'Not assigned'}</Typography></Box>
    </Box>
    <Button component={Link} to={'/employee/directory?view=hierarchy&manager='+data.id} sx={{alignSelf:'flex-start'}}>View direct reports</Button>
   </>}
  </Stack>}
 </Section>;
}
