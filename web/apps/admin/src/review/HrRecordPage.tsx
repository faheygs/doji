import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { validHrDraft, type HrDraft, type HrKind, type HrRecord, type OnboardingDetails } from '@doji/portal-data/employee-hr';
import { Heading, Section } from '../workspace/RecordPrimitives';
import { HrEmployeePicker } from './HrEmployeePicker';
import { pendingHr, useHrRecord, useHrSave, useHrSession } from './hrState';
import { hrStatus } from './HrTablePage';
import { clearHrDraft, hrDraft, newHrId, retainHrDraft, type HrEdit } from './hrDrafts';

export function HrRecordPage({controller,kind,id}:{controller:EmployeeSessionController;kind:HrKind;id:string}) {
  const {permitted,state}=useHrSession(controller),query=useHrRecord(controller,kind,id);
  const navigate=useNavigate(),creating=id==='new';
  const newId=state.session?newHrId(state.session):'';
  const [revision,setRevision]=useState(0);
  const record=permitted?query.data:undefined;
  const save=useHrSave(controller,input=>{
    if(state.session)clearHrDraft(state.session,input.kind,input.target);
    setRevision(v=>v+1);
    if(creating)navigate('/hr/onboarding/'+input.target,{replace:true});
  });
  const pending=pendingHr(controller);
  const back=kind==='employee'?'/hr/directory':'/hr/onboarding';
  return <Stack spacing={2.5}>
    <Button component={Link} to={back} sx={{alignSelf:'flex-start'}}>Back</Button>
    <Heading title={creating?'New onboarding record':record?.name??(kind==='employee'?'Employee':'Onboarding record')}
      description={record?.recordId??(kind==='employee'?record?.email??'Work details':'Prepare an accepted hire.')} />
    {!permitted?<Alert severity="warning">HR administration access is required.</Alert>:
      <>
        {query.isError&&<Alert severity="error" action={<Button onClick={()=>void query.refetch()}>Retry</Button>}>Record could not be loaded. Your edits are kept.</Alert>}
        {query.fetchStatus==='paused'&&<Alert severity="warning">Offline. Reconnect before saving.</Alert>}
        {!creating&&query.isPending&&<Typography role="status">Loading record…</Typography>}
        {!creating&&query.isSuccess&&record===null&&<Alert severity="info">This record is not available.</Alert>}
        {save.notice&&<Alert severity="success">{save.notice}</Alert>}
        {save.error&&!pending&&<Alert severity="error">{save.error}</Alert>}
        {pending&&!save.busy&&<Alert severity="warning" action={<Button onClick={()=>void save.save()}>Retry save</Button>}>Save not confirmed. Retry the same save.</Alert>}
        {(creating||record)&&<HrEditor key={`${id}:${revision}`} controller={controller} kind={kind} target={creating?newId:id}
          record={record??null} defaultOwner={state.operator?.user_id??''} busy={save.busy}
          blocked={query.isError||query.fetchStatus==='paused'||!!pending||save.busy||(!creating&&record?.status==='disabled')}
          onEdit={save.clearFeedback} submit={draft=>void save.save(draft)} />}
      </>}
  </Stack>;
}
function details(record:HrRecord|null,owner:string):OnboardingDetails {
  return {name:record?.name??'',email:record?.email??'',team:record?.team??'',title:record?.title??'',managerId:record?.managerId??null,
    ownerId:record?.ownerId??owner,startDate:record?.startDate??null,timezone:record?.timezone??'UTC',
    status:record&&['preparing','ready','cancelled'].includes(record.status)?record.status as OnboardingDetails['status']:'preparing'};
}
function HrEditor({controller,kind,target,record,defaultOwner,blocked,busy,onEdit,submit}:{
  controller:EmployeeSessionController;kind:HrKind;target:string;record:HrRecord|null;defaultOwner:string;
  blocked:boolean;busy:boolean;onEdit:()=>void;submit:(draft:HrDraft)=>void;
}) {
  const session=controller.getSnapshot().session!;
  const [draft,setLocalDraft]=useState<HrEdit|null>(()=>hrDraft(session,kind,target)),[dateError,setDateError]=useState(false);
  const setDraft=(next:HrEdit|null)=>{onEdit();retainHrDraft(session,kind,target,next);setLocalDraft(next);};
  const base=details(record,defaultOwner),data=draft?.data??base;
  const stale=!!draft&&draft.revision!==(record?.revision??0),disabled=blocked||stale;
  const update=(patch:Partial<OnboardingDetails>)=>setDraft({data:{...data,...patch},revision:draft?.revision??record?.revision??0});
  const input:HrDraft=kind==='employee'?{kind,target,expectedRevision:draft?.revision??record?.revision??0,
    data:{team:data.team,title:data.title,managerId:data.managerId}}:
    {kind,target,expectedRevision:draft?.revision??record?.revision??0,data};
  const changed=!record||JSON.stringify(data)!==JSON.stringify(base);
  return <Stack spacing={2.5}>
    {stale&&<Alert severity="warning" action={<Button onClick={()=>{setDraft(null);setDateError(false);}}>Load latest</Button>}>This record changed while you were editing. Review the latest version before saving.</Alert>}
    <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',lg:kind==='onboarding'?'1.3fr 1fr':'1fr'},gap:2.5,alignItems:'start'}}>
      <Stack spacing={2.5}>
        {kind==='onboarding'&&<Section title="Employee details"><Stack spacing={2}>
          <TextField label="Full name" required value={data.name} disabled={disabled} onChange={e=>update({name:e.target.value})} slotProps={{htmlInput:{maxLength:120}}}/>
          <TextField label="Personal email" type="email" value={data.email} disabled={disabled} onChange={e=>update({email:e.target.value})}
            error={!!data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)}
            helperText={data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)?'Enter a valid email address.':undefined}
            required={data.status==='ready'} slotProps={{htmlInput:{maxLength:254}}}/>
        </Stack></Section>}
        <Section title="Work details"><Stack spacing={2}>
          <TextField label="Team" value={data.team} required={kind==='onboarding'&&data.status==='ready'} disabled={disabled}
            onChange={e=>update({team:e.target.value})} slotProps={{htmlInput:{maxLength:80}}}/>
          <TextField label="Job title" value={data.title} required={kind==='onboarding'&&data.status==='ready'} disabled={disabled}
            onChange={e=>update({title:e.target.value})} slotProps={{htmlInput:{maxLength:120}}}/>
          <HrEmployeePicker controller={controller} label="Reports to" value={data.managerId} disabled={disabled}
            required={kind==='onboarding'&&data.status==='ready'}
            {...(kind==='employee'?{exclude:target}:{})} onChange={managerId=>update({managerId})}/>
          {kind==='employee'&&<Button component={Link} to={'/hr/directory?view=hierarchy&manager='+target} sx={{alignSelf:'flex-start'}}>View direct reports</Button>}
        </Stack></Section>
      </Stack>
      {kind==='onboarding'&&<Section title="Onboarding"><Stack spacing={2}>
        <HrEmployeePicker controller={controller} label="Onboarding owner" value={data.ownerId||null} required disabled={disabled} onChange={ownerId=>update({ownerId:ownerId??''})}/>
        <LocalizationProvider dateAdapter={AdapterDayjs}><DatePicker label="Start date" value={data.startDate?dayjs(data.startDate):null}
          disabled={disabled} onError={error=>setDateError(!!error)}
          onChange={value=>{if(!value||value.isValid())update({startDate:value?value.format('YYYY-MM-DD'):null});}}
          slotProps={{textField:{required:data.status==='ready',helperText:dateError?'Enter a valid date.':undefined}}}/></LocalizationProvider>
        <TextField label="Time zone" value={data.timezone} disabled={disabled} onChange={e=>update({timezone:e.target.value})} helperText="For example, America/Denver"/>
        <TextField select label="Status" value={data.status} disabled={disabled} onChange={e=>update({status:e.target.value as OnboardingDetails['status']})}>
          {(['preparing','ready','cancelled'] as const).map(status=><MenuItem key={status} value={status}>{hrStatus(status)}</MenuItem>)}
        </TextField>
        <Typography variant="body2" color="text.secondary">Ready for setup does not create an account or grant access.</Typography>
      </Stack></Section>}
    </Box>
    <Stack direction="row" spacing={1.5} sx={{justifyContent:'flex-end'}}>
      <Button disabled={disabled||!draft} onClick={()=>{setDraft(null);setDateError(false);}}>Reset changes</Button>
      <Button variant="contained" loading={busy} disabled={disabled||!changed||dateError||!validHrDraft(input)} onClick={()=>submit(input)}>{record?'Save changes':'Create record'}</Button>
    </Stack>
  </Stack>;
}
