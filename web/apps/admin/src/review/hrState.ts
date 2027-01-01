import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { portalKey, type PortalSession } from '@doji/portal-data';
import type { EmployeeSessionController } from '@doji/portal-data/employee';
import { readHrPage, readHrRecord, type HrDraft, type HrInput, type HrKind, type HrPageOptions } from '@doji/portal-data/employee-hr';

export function useHrSession(controller: EmployeeSessionController) {
  const state = useSyncExternalStore(controller.subscribe,controller.getSnapshot);
  return { state, permitted: state.phase === 'ready' && state.operator?.capabilities.operator_manage === true && controller.employeeHrEnabled };
}
export function useHrPage(controller: EmployeeSessionController, options: HrPageOptions) {
  const { state, permitted } = useHrSession(controller);
  return useQuery({ queryKey: state.session ? portalKey(state.session,'team',{view:'hr-page',filter:JSON.stringify(options)}) : ['disabled-hr'],
    enabled:permitted, queryFn:({signal})=>readHrPage(controller,options,signal) });
}
export function useHrRecord(controller: EmployeeSessionController, kind: HrKind, id: string) {
  const { state, permitted } = useHrSession(controller);
  return useQuery({ queryKey: state.session ? portalKey(state.session,'team',{view:'hr-record',kind,id}) : ['disabled-hr-record'],
    enabled:permitted && id !== 'new', queryFn:({signal})=>readHrRecord(controller,kind,id,signal) });
}
const pending = new WeakMap<PortalSession,HrInput>();
export function pendingHr(controller: EmployeeSessionController) {
  const session=controller.getSnapshot().session;return session ? pending.get(session) : undefined;
}
export function useHrSave(controller: EmployeeSessionController,onSaved:(input:HrInput)=>void) {
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const mounted=useRef(true),inFlight=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const save=async(draft?:HrDraft)=>{
    const captured=controller.getSnapshot(),session=captured.session;
    if(!session||inFlight.current)return;
    const retained=pending.get(session);
    if((retained&&draft)||(!retained&&!draft))return;
    const input=retained??structuredClone({...draft!,requestId:crypto.randomUUID()}) as HrInput;
    pending.set(session,input);inFlight.current=true;setBusy(true);setError('');setNotice('');
    const current=()=>mounted.current&&controller.getSnapshot().session===session;
    try{await controller.hrCommand(input,new AbortController().signal);}
    catch(e){
      inFlight.current=false;if(!current())return;
      const status=e&&typeof e==='object'&&'status' in e?Number(e.status):0;
      if([400,403,409].includes(status)){
        pending.delete(session);
        setError(status===409?'This record changed. Load the latest version before saving.':status===403?
          'You no longer have permission to save this record.':'Check the fields and selected employees. Reporting lines cannot form a loop.');
      }else setError('Save could not be confirmed. Retry the same save.');
      if(status===409){
        try{await captured.cache?.invalidateQueries({queryKey:['portal',session.realm,session.subject,session.epoch,'team']},{cancelRefetch:false});}
        catch{/* The read panel exposes its own retry; never replay the rejected save. */}
      }
      if(current())setBusy(false);return;
    }
    pending.delete(session);
    if(current()){
      onSaved(input);setNotice('Saved.');
      try{await captured.cache?.invalidateQueries({queryKey:['portal',session.realm,session.subject,session.epoch,'team']},{cancelRefetch:false});}
      catch{if(current())setError('Saved, but the latest details could not be loaded.');}
    }
    inFlight.current=false;if(current())setBusy(false);
  };
  const clearFeedback=()=>{setError('');setNotice('');};
  return {busy,error,notice,save,clearFeedback};
}
