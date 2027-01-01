import { Autocomplete, Button, Stack, TextField } from '@mui/material';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { useAccessEmployees } from './useAccessEmployees';

export function HrEmployeePicker({controller,label,value,onChange,disabled=false,required=false,exclude}: {
  controller:EmployeeSessionController;label:string;value:string|null;onChange:(id:string|null)=>void;
  disabled?:boolean;required?:boolean;exclude?:string;
}) {
  const directory=useAccessEmployees(controller),selected=useAccessEmployees(controller,value?[value]:[]);
  const values=[...new Map([...selected.employees,...directory.employees].map(e=>[e.id,e])).values()];
  const failed=directory.query.isError||selected.query.isError;
  return <Stack spacing={.5}>
    <Autocomplete options={values.filter(e=>e.id!==exclude)} value={values.find(e=>e.id===value)??null}
      disabled={disabled} loading={directory.query.isFetching||selected.query.isFetching}
      filterOptions={options=>options} getOptionLabel={e=>e.name} isOptionEqualToValue={(a,b)=>a.id===b.id}
      getOptionDisabled={e=>e.status!=='active'}
      onInputChange={(_,input,reason)=>{if(reason==='input'||reason==='clear')directory.setSearch(input);}}
      onChange={(_,employee)=>onChange(employee?.id??null)}
      renderInput={params=><TextField {...params} label={label} required={required} error={failed}
        helperText={failed?'Employees could not be loaded.':directory.hasMore?'Search by name or email to find more employees.':undefined} />}
    />
    {failed&&<Button onClick={()=>{void directory.query.refetch();void selected.query.refetch();}} sx={{alignSelf:'flex-start'}}>Retry employees</Button>}
  </Stack>;
}
